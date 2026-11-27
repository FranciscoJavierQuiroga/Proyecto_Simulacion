from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from sim.config import SimulationConfig, default_config
from sim.simulation import Simulation
from sim.validation import recommended_dt, validate_integrator

from . import jobs
from .schemas import JobRequest, SimulateRequest

ROOT = Path(__file__).resolve().parents[1]
WEB_DIST = ROOT / "web" / "dist"

app = FastAPI(
    title="Cupula de Hierro Naval API",
    version="1.0.0",
    description="Simulacion de los subsistemas de defensa, ataque y ambiente.",
)

app.add_middleware(GZipMiddleware, minimum_size=1024)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

_ALIASES = {
    "n_attackers": "threats.n_attackers",
    "interceptors": "interceptor.count",
    "interceptor_count": "interceptor.count",
    "kill_radius": "interceptor.kill_radius",
    "tti_max": "fire_control.tti_max",
    "tti_min": "fire_control.tti_min",
    "salvo": "fire_control.salvo",
    "wind_speed": "environment.wind_speed",
    "wind_direction": "environment.wind_direction_deg",
    "sea_state": "environment.sea_state",
}


def _coerce(current: Any, value: Any) -> Any:
    if isinstance(current, bool):
        return bool(value)
    if isinstance(current, int):
        return int(value)
    if isinstance(current, float):
        return float(value)
    if isinstance(current, str):
        return str(value)
    return value


def _apply_override(config: SimulationConfig, key: str, value: Any) -> None:
    path = _ALIASES.get(key, key)
    parts = path.split(".")
    target: Any = config
    for part in parts[:-1]:
        if not hasattr(target, part):
            raise HTTPException(status_code=422, detail=f"Parametro desconocido: {key}")
        target = getattr(target, part)
    leaf = parts[-1]
    if not hasattr(target, leaf):
        raise HTTPException(status_code=422, detail=f"Parametro desconocido: {key}")
    try:
        setattr(target, leaf, _coerce(getattr(target, leaf), value))
    except (TypeError, ValueError) as exc:
        raise HTTPException(status_code=422, detail=f"Valor invalido para {key}: {exc}") from exc


def _build_config(data: dict[str, Any] | None) -> SimulationConfig:
    if not data:
        return default_config()
    try:
        return SimulationConfig.from_dict(data)
    except (TypeError, ValueError) as exc:
        raise HTTPException(status_code=422, detail=f"Configuracion invalida: {exc}") from exc


@app.get("/api/health")
def health() -> dict[str, Any]:
    return {"status": "ok", "service": "cupula-naval", "version": app.version}


@app.get("/api/config/default")
def config_default() -> dict[str, Any]:
    return default_config().to_dict()


@app.get("/api/cache/montecarlo")
def cached_montecarlo() -> dict[str, Any]:
    path = ROOT / "server" / "data" / "montecarlo.json"
    if not path.exists():
        raise HTTPException(status_code=404, detail="Sin resultados precalculados")
    return json.loads(path.read_text(encoding="utf-8"))


@app.get("/api/validation")
def validation() -> dict[str, Any]:
    rows = validate_integrator()
    parsed: list[dict[str, Any]] = []
    for row in rows:
        order = row.get("observed_order")
        parsed.append(
            {
                "dt": row["dt"],
                "vacuum_error_m": row["vacuum_error_m"],
                "drag_error_m": row["drag_error_m"],
                "observed_order": float(order) if order not in ("", None) else None,
            }
        )
    return {
        "rows": parsed,
        "recommended_dt": recommended_dt(rows, tolerance=1.0),
        "tolerance_m": 1.0,
        "t_end": 12.0,
    }


@app.post("/api/simulate")
def simulate(request: SimulateRequest) -> dict[str, Any]:
    import time

    started = time.perf_counter()
    config = _build_config(request.config)
    if request.overrides:
        for key, value in request.overrides.items():
            _apply_override(config, key, value)
    if request.frame_interval is not None:
        config.frame_interval = request.frame_interval

    try:
        result = Simulation(config).run(record_frames=request.include_frames)
    except (TypeError, ValueError) as exc:
        raise HTTPException(status_code=422, detail=f"No se pudo simular: {exc}") from exc

    elapsed_ms = (time.perf_counter() - started) * 1000.0
    environment = result.environment
    return {
        "outcome": result.outcome,
        "events": result.events,
        "frames": result.frames,
        "meta": {
            "dt": config.dt,
            "frame_interval": config.frame_interval,
            "duration": config.t_end,
            "n_frames": len(result.frames),
            "elapsed_ms": round(elapsed_ms, 2),
            "config": config.to_dict(),
            "environment": {
                "gravity": environment.gravity,
                "air_density": environment.config.air_density,
                "earth_radius": environment.config.earth_radius,
                "radar_height": environment.config.radar_height,
                "wind_speed": environment.wind_speed,
                "wind_direction_deg": environment.wind_direction_deg,
                "sea_state": environment.sea_state,
                "wave_height": environment.wave_height,
            },
        },
    }


@app.post("/api/jobs")
def create_job(request: JobRequest) -> dict[str, str]:
    job = jobs.submit(request.model_dump())
    return {"job_id": job.id}


@app.get("/api/jobs/{job_id}")
def get_job(job_id: str) -> dict[str, Any]:
    job = jobs.get(job_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Job no encontrado")
    return job.to_dict()


if (WEB_DIST / "assets").is_dir():
    app.mount("/assets", StaticFiles(directory=WEB_DIST / "assets"), name="assets")


@app.get("/{full_path:path}", include_in_schema=False)
def spa(full_path: str) -> FileResponse:
    if full_path.startswith("api/"):
        raise HTTPException(status_code=404, detail="Endpoint no encontrado")
    index = WEB_DIST / "index.html"
    if not index.exists():
        raise HTTPException(status_code=404, detail="Frontend no compilado (web/dist)")
    candidate = (WEB_DIST / full_path).resolve()
    if full_path and candidate.is_file() and WEB_DIST.resolve() in candidate.parents:
        return FileResponse(candidate)
    return FileResponse(index)


if __name__ == "__main__":  # pragma: no cover
    import uvicorn

    uvicorn.run("server.main:app", host="0.0.0.0", port=8000, reload=True)
