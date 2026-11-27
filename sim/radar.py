from __future__ import annotations

import numpy as np

from .config import RadarConfig
from .environment import Environment


class Radar:
    def __init__(self, config: RadarConfig, env: Environment):
        self.config = config
        self.env = env

    def horizon_range(self, target_altitude: float) -> float:
        earth = self.env.config.earth_radius
        antenna = self.env.config.radar_height
        target = max(0.0, target_altitude)
        return float(np.sqrt(2.0 * earth * antenna) + np.sqrt(2.0 * earth * target))

    def range_to(self, position: np.ndarray) -> float:
        return float(np.linalg.norm(position))

    def in_coverage(self, position: np.ndarray) -> bool:
        distance = self.range_to(position)
        if distance > self.config.max_range:
            return False
        if distance > self.horizon_range(float(position[2])):
            return False
        return True

    def detects(self, threat, rng, deterministic: bool) -> bool:
        if not self.in_coverage(threat.pos):
            return False
        if deterministic:
            return True
        return bool(rng.random() < self.config.detection_probability)

    def clutter_count(self, rng, deterministic: bool) -> int:
        if deterministic or self.config.clutter_rate <= 0.0:
            return 0
        rate = self.config.clutter_rate * (1.0 + self.env.sea_state)
        return int(rng.poisson(rate))
