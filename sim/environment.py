from __future__ import annotations

import numpy as np

from .config import EnvironmentConfig


class Environment:
    def __init__(
        self,
        config: EnvironmentConfig,
        wind_speed: float | None = None,
        wind_direction_deg: float | None = None,
        sea_state: float | None = None,
        wave_height: float | None = None,
    ):
        self.config = config
        self.wind_speed = config.wind_speed if wind_speed is None else wind_speed
        self.wind_direction_deg = (
            config.wind_direction_deg if wind_direction_deg is None else wind_direction_deg
        )
        self.sea_state = config.sea_state if sea_state is None else sea_state
        self.wave_height = config.wave_height if wave_height is None else wave_height

    @classmethod
    def sample(cls, config: EnvironmentConfig, rng, deterministic: bool) -> "Environment":
        if deterministic:
            return cls(config, wind_speed=0.0, wind_direction_deg=0.0, sea_state=0.0, wave_height=0.0)
        wind_speed = float(max(0.0, rng.normal(9.0, 4.0)))
        wind_direction = float(rng.uniform(0.0, 360.0))
        sea_state = float(np.clip(rng.normal(3.0, 1.2), 0.0, 9.0))
        wave_height = float(0.1 * sea_state * sea_state)
        return cls(
            config,
            wind_speed=wind_speed,
            wind_direction_deg=wind_direction,
            sea_state=sea_state,
            wave_height=wave_height,
        )

    @property
    def gravity(self) -> float:
        return self.config.gravity

    def gravity_vector(self) -> np.ndarray:
        return np.array([0.0, 0.0, -self.config.gravity])

    def wind_vector(self) -> np.ndarray:
        angle = np.deg2rad(self.wind_direction_deg)
        return np.array(
            [self.wind_speed * np.cos(angle), self.wind_speed * np.sin(angle), 0.0]
        )

    def drag_accel(self, vel: np.ndarray, mass: float, cd: float, area: float) -> np.ndarray:
        if mass <= 0.0:
            return np.zeros(3)
        relative = vel - self.wind_vector()
        speed = float(np.linalg.norm(relative))
        if speed == 0.0:
            return np.zeros(3)
        factor = 0.5 * self.config.air_density * cd * area / mass
        return -factor * speed * relative
