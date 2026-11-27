from __future__ import annotations

import numpy as np

from .config import FireControlConfig
from .state_machine import ThreatState


def time_to_impact(threat, ship_hit_radius: float) -> float:
    position = threat.pos
    velocity = threat.vel
    distance = float(np.linalg.norm(position))
    if distance == 0.0:
        return 0.0
    radial = -float(np.dot(position, velocity)) / distance
    if radial <= 0.0:
        return float("inf")
    remaining = max(0.0, distance - ship_hit_radius)
    return remaining / radial


def engagement_tti(threat, config: FireControlConfig, ship_hit_radius: float) -> float | None:
    if threat.state != ThreatState.EVALUATED_LETHAL:
        return None
    tti = time_to_impact(threat, ship_hit_radius)
    if config.tti_min <= tti <= config.tti_max:
        return tti
    return None
