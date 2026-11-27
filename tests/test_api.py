from __future__ import annotations

import time

from fastapi.testclient import TestClient

from server.main import app
from sim.config import default_config

client = TestClient(app)


def _small_config() -> dict:
    config = default_config().to_dict()
    config["t_end"] = 40.0
    config["threats"]["n_attackers"] = 2
    config["threats"]["arrival_interval"] = 2.0
    return config


def test_health() -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_default_config() -> None:
    response = client.get("/api/config/default")
    assert response.status_code == 200
    body = response.json()
    assert body["threats"]["n_attackers"] == 5
    assert body["interceptor"]["count"] == 16


def test_validation() -> None:
    response = client.get("/api/validation")
    assert response.status_code == 200
    body = response.json()
    assert len(body["rows"]) == 5
    assert body["recommended_dt"] is not None
    assert body["rows"][-1]["observed_order"] is not None


def test_simulate() -> None:
    response = client.post(
        "/api/simulate",
        json={
            "config": _small_config(),
            "overrides": {"mode": "deterministic", "salvo": 2},
            "frame_interval": 0.5,
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert set(body) == {"outcome", "events", "frames", "meta"}
    assert body["outcome"]["n_attackers"] == 2
    assert body["frames"], "debe registrar frames"
    assert body["meta"]["n_frames"] == len(body["frames"])
    assert body["meta"]["config"]["mode"] == "deterministic"
    assert body["meta"]["config"]["fire_control"]["salvo"] == 2
    assert body["meta"]["environment"]["wind_speed"] == 0.0
    assert "sea_state" in body["meta"]["environment"]


def test_simulate_rejects_unknown_override() -> None:
    response = client.post("/api/simulate", json={"overrides": {"no_existe": 1}})
    assert response.status_code == 422


def _wait_job(job_id: str, timeout: float = 60.0) -> dict:
    deadline = time.time() + timeout
    while time.time() < deadline:
        response = client.get(f"/api/jobs/{job_id}")
        assert response.status_code == 200
        body = response.json()
        if body["status"] in {"done", "error"}:
            return body
        time.sleep(0.2)
    raise AssertionError("job no termino a tiempo")


def test_montecarlo_job() -> None:
    response = client.post(
        "/api/jobs",
        json={
            "type": "montecarlo",
            "config": _small_config(),
            "runs": 2,
            "levels": [2],
        },
    )
    assert response.status_code == 200
    job = _wait_job(response.json()["job_id"])
    assert job["status"] == "done", job.get("error")
    assert job["progress"] == 1.0
    assert job["result"]["runs"] == 2
    assert len(job["result"]["levels"]) == 1
    level = job["result"]["levels"][0]
    assert level["runs"] == 2
    assert 0.0 <= level["survival_rate"] <= 1.0


def test_sensitivity_job() -> None:
    response = client.post(
        "/api/jobs",
        json={
            "type": "sensitivity",
            "config": _small_config(),
            "parameter": "interceptor.count",
            "values": [8.0, 12.0],
            "n_attackers": 2,
            "runs": 1,
        },
    )
    assert response.status_code == 200
    job = _wait_job(response.json()["job_id"])
    assert job["status"] == "done", job.get("error")
    assert len(job["result"]["sensitivity"]) == 2


def test_cached_montecarlo() -> None:
    response = client.get("/api/cache/montecarlo")
    assert response.status_code == 200
    body = response.json()
    assert body["runs"] == 100
    assert len(body["levels"]) == 3
    assert body["sensitivity"]


def test_unknown_api_route() -> None:
    response = client.get("/api/no-existe")
    assert response.status_code == 404
