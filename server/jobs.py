from __future__ import annotations

import threading
import time
import traceback
import uuid
from dataclasses import dataclass, field
from typing import Any

from sim.config import SimulationConfig, default_config
from sim.montecarlo import run_level, run_sensitivity

_JOB_TTL = 3600.0
_JOBS: dict[str, "Job"] = {}
_LOCK = threading.Lock()


@dataclass
class Job:
    id: str
    kind: str
    status: str = "queued"
    progress: float = 0.0
    message: str = ""
    result: dict[str, Any] | None = None
    error: str | None = None
    created_at: float = field(default_factory=time.time)
    updated_at: float = field(default_factory=time.time)
    _last_progress_at: float = field(default=0.0, repr=False)

    def set_progress(self, value: float, message: str | None = None) -> None:
        now = time.time()
        value = max(0.0, min(1.0, float(value)))
        if value < 1.0 and now - self._last_progress_at < 0.05:
            return
        self.progress = value
        if message is not None:
            self.message = message
        self.updated_at = now
        self._last_progress_at = now

    def to_dict(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "kind": self.kind,
            "status": self.status,
            "progress": round(self.progress, 4),
            "message": self.message,
            "result": self.result,
            "error": self.error,
        }


def _cleanup() -> None:
    now = time.time()
    with _LOCK:
        stale = [key for key, job in _JOBS.items() if now - job.updated_at > _JOB_TTL]
        for key in stale:
            _JOBS.pop(key, None)


def get(job_id: str) -> Job | None:
    with _LOCK:
        return _JOBS.get(job_id)


def submit(payload: dict[str, Any]) -> Job:
    _cleanup()
    job = Job(id=uuid.uuid4().hex[:12], kind=str(payload.get("type", "montecarlo")))
    with _LOCK:
        _JOBS[job.id] = job
    thread = threading.Thread(target=_run_job, args=(job, payload), daemon=True)
    thread.start()
    return job


def _base_config(payload: dict[str, Any]) -> SimulationConfig:
    data = payload.get("config")
    if not data:
        return default_config()
    return SimulationConfig.from_dict(data)


def _run_job(job: Job, payload: dict[str, Any]) -> None:
    job.status = "running"
    job.message = "Iniciando..."
    job.updated_at = time.time()
    try:
        if payload.get("type") == "sensitivity":
            job.result = _run_sensitivity_job(job, payload)
        else:
            job.result = _run_montecarlo_job(job, payload)
        job.status = "done"
        job.progress = 1.0
        job.message = "Completado"
    except Exception:  # pragma: no cover - defensive
        job.status = "error"
        job.error = traceback.format_exc(limit=3)
        job.message = "Error en el calculo"
    finally:
        job.updated_at = time.time()


def _run_montecarlo_job(job: Job, payload: dict[str, Any]) -> dict[str, Any]:
    base = _base_config(payload)
    levels = payload.get("levels") or [5, 10, 20]
    levels = [int(value) for value in levels]
    runs = int(payload.get("runs") or base.montecarlo_runs)
    sensitivity = payload.get("sensitivity")

    total_units = len(levels) + (len(sensitivity["values"]) if sensitivity else 0)
    main_span = 1.0 if not sensitivity else 0.8
    sensitivity_span = 0.0 if not sensitivity else 0.2

    results: list[dict[str, Any]] = []
    for index, n_attackers in enumerate(levels):
        def callback(done: int, total: int, index: int = index) -> None:
            fraction = (index + done / max(total, 1)) / len(levels)
            job.set_progress(
                main_span * fraction,
                f"N_a={n_attackers}: corrida {done}/{total}",
            )

        level = run_level(base, n_attackers, runs, progress=callback)
        results.append(vars(level))

    sensitivity_results: list[dict[str, Any]] = []
    if sensitivity:
        values = [float(value) for value in sensitivity["values"]]
        n_attackers = int(sensitivity.get("n_attackers", 20))
        sens_runs = int(sensitivity.get("runs", 40))
        parameter = str(sensitivity.get("parameter", "interceptor.count"))

        def sens_callback(done: int, total: int) -> None:
            fraction = done / max(total, 1)
            job.set_progress(
                main_span + sensitivity_span * fraction,
                f"Sensibilidad {parameter}: {done}/{total}",
            )

        sensitivity_results = run_sensitivity(
            base,
            parameter=parameter,
            values=values,
            n_attackers=n_attackers,
            runs=sens_runs,
            progress=sens_callback,
        )

    return {
        "confidence": base.confidence,
        "runs": runs,
        "levels": results,
        "sensitivity": sensitivity_results,
    }


def _run_sensitivity_job(job: Job, payload: dict[str, Any]) -> dict[str, Any]:
    base = _base_config(payload)
    parameter = str(payload.get("parameter") or "interceptor.count")
    values = [float(value) for value in (payload.get("values") or [8, 12, 16, 20, 24])]
    n_attackers = int(payload.get("n_attackers", 20))
    runs = int(payload.get("runs") or 40)

    def callback(done: int, total: int) -> None:
        job.set_progress(done / max(total, 1), f"Sensibilidad: {done}/{total}")

    rows = run_sensitivity(
        base,
        parameter=parameter,
        values=values,
        n_attackers=n_attackers,
        runs=runs,
        progress=callback,
    )
    return {
        "confidence": base.confidence,
        "runs": runs,
        "levels": [],
        "sensitivity": rows,
    }
