from __future__ import annotations

from dataclasses import dataclass

import numpy as np

from .config import InterceptorConfig


@dataclass
class Interceptor:
    id: int
    target_id: int
    launch_time: float
    pos: np.ndarray
    vel: np.ndarray
    launched: bool = False
    active: bool = True
    failed: bool = False
    flight_start: float = -1.0

    def update(self, dt: float, t: float, target_pos: np.ndarray, config: InterceptorConfig) -> None:
        if not self.active or t < self.launch_time:
            return
        if not self.launched:
            self.launched = True
            self.flight_start = t
            direction = target_pos - self.pos
            norm = float(np.linalg.norm(direction))
            if norm > 0.0:
                self.vel = config.speed * direction / norm
        to_target = target_pos - self.pos
        distance = float(np.linalg.norm(to_target))
        if distance > 0.0:
            desired = config.speed * to_target / distance
            delta = desired - self.vel
            delta_norm = float(np.linalg.norm(delta))
            max_delta = config.max_accel * dt
            if delta_norm > max_delta and delta_norm > 0.0:
                delta = delta * (max_delta / delta_norm)
            self.vel = self.vel + delta
            speed = float(np.linalg.norm(self.vel))
            if speed > config.speed and speed > 0.0:
                self.vel = self.vel * (config.speed / speed)
        self.pos = self.pos + self.vel * dt
        if t - self.flight_start > config.max_flight_time:
            self.failed = True
            self.active = False

    def distance_to(self, position: np.ndarray) -> float:
        return float(np.linalg.norm(self.pos - position))
