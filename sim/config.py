from __future__ import annotations

import json
from dataclasses import dataclass, field, fields, is_dataclass
from pathlib import Path
from typing import Any, get_type_hints


@dataclass
class EnvironmentConfig:
    gravity: float = 9.80665
    air_density: float = 1.225
    earth_radius: float = 6371000.0
    radar_height: float = 25.0
    wind_speed: float = 0.0
    wind_direction_deg: float = 0.0
    sea_state: float = 0.0
    wave_height: float = 0.0


@dataclass
class RadarConfig:
    max_range: float = 40000.0
    sweep_period: float = 1.0
    capacity: int = 20
    detection_probability: float = 0.95
    clutter_rate: float = 0.05


@dataclass
class FireControlConfig:
    latency: float = 2.0
    tti_min: float = 3.0
    tti_max: float = 45.0
    salvo: int = 1
    evaluation_time: float = 1.5


@dataclass
class InterceptorConfig:
    count: int = 16
    speed: float = 900.0
    max_accel: float = 500.0
    kill_radius: float = 150.0
    kill_probability: float = 0.85
    max_flight_time: float = 35.0


@dataclass
class ThreatConfig:
    n_attackers: int = 5
    arrival_interval: float = 6.0
    ballistic_fraction: float = 0.5
    ballistic_speed: float = 620.0
    skimmer_speed: float = 300.0
    skimmer_altitude: float = 15.0
    launch_range: float = 22000.0
    launch_range_jitter: float = 1200.0
    azimuth_deg: float = 90.0
    azimuth_spread_deg: float = 22.0
    mass: float = 1000.0
    drag_coefficient: float = 0.15
    cross_section: float = 0.25
    lethal_radius: float = 450.0
    ship_hit_radius: float = 90.0
    aim_offset_std: float = 300.0


@dataclass
class SimulationConfig:
    dt: float = 0.05
    t_end: float = 300.0
    seed: int = 20261126
    mode: str = "stochastic"
    frame_interval: float = 0.1
    montecarlo_runs: int = 100
    confidence: float = 0.95
    environment: EnvironmentConfig = field(default_factory=EnvironmentConfig)
    radar: RadarConfig = field(default_factory=RadarConfig)
    fire_control: FireControlConfig = field(default_factory=FireControlConfig)
    interceptor: InterceptorConfig = field(default_factory=InterceptorConfig)
    threats: ThreatConfig = field(default_factory=ThreatConfig)

    @property
    def deterministic(self) -> bool:
        return self.mode.strip().lower() in {"deterministic", "deterministico", "determinístico"}

    def to_dict(self) -> dict[str, Any]:
        return _to_dict(self)

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "SimulationConfig":
        return _from_dict(cls, data)

    def save(self, path: str | Path) -> None:
        Path(path).write_text(json.dumps(self.to_dict(), indent=2, ensure_ascii=False), encoding="utf-8")

    @classmethod
    def load(cls, path: str | Path) -> "SimulationConfig":
        return cls.from_dict(json.loads(Path(path).read_text(encoding="utf-8")))


def _to_dict(obj: Any) -> Any:
    if is_dataclass(obj):
        return {f.name: _to_dict(getattr(obj, f.name)) for f in fields(obj)}
    return obj


def _from_dict(cls: type, data: dict[str, Any]) -> Any:
    hints = get_type_hints(cls)
    kwargs: dict[str, Any] = {}
    for f in fields(cls):
        if f.name not in data:
            continue
        value = data[f.name]
        target = hints.get(f.name)
        if is_dataclass(target):
            kwargs[f.name] = _from_dict(target, value)
        else:
            kwargs[f.name] = value
    return cls(**kwargs)


def default_config() -> SimulationConfig:
    return SimulationConfig()
