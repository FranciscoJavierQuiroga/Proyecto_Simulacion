from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np

from .config import ThreatConfig
from .environment import Environment
from .integrator import rk4_point_mass
from .state_machine import ThreatState


@dataclass
class Threat:
    id: int
    kind: str
    pos: np.ndarray
    vel: np.ndarray
    aim: np.ndarray
    spawn_time: float
    mass: float
    cd: float
    area: float
    altitude: float = 0.0
    state: ThreatState = ThreatState.UNDETECTED
    lethal: bool = False
    detected_at: float = -1.0
    evaluated_at: float = -1.0
    engaged_at: float = -1.0
    engaged_by: int = -1
    interceptors_fired: int = 0
    active: bool = True
    terminal_time: float = -1.0
    metadata: dict = field(default_factory=dict)

    def accel(self, vel: np.ndarray, env: Environment) -> np.ndarray:
        return env.gravity_vector() + env.drag_accel(vel, self.mass, self.cd, self.area)

    def drag_factor(self, env: Environment) -> float:
        if self.mass <= 0.0:
            return 0.0
        return 0.5 * env.config.air_density * self.cd * self.area / self.mass

    def update(self, dt: float, env: Environment) -> None:
        gravity = 0.0 if self.kind == "skimmer" else env.gravity
        self.pos, self.vel = rk4_point_mass(
            self.pos, self.vel, dt, gravity, self.drag_factor(env), env.wind_vector()
        )
        if self.kind == "skimmer":
            self.pos[2] = self.altitude
            self.vel[2] = 0.0

    def accel_with(self, env: Environment):
        return lambda _pos, vel: self.accel(vel, env)

    def predicted_impact_distance(self, env: Environment, max_time: float = 180.0) -> float:
        if self.kind == "skimmer":
            return _horizontal_closest_approach(self.pos, self.vel)
        gravity = env.gravity
        drag = self.drag_factor(env)
        wind = env.wind_vector()
        pos = self.pos.copy()
        vel = self.vel.copy()
        dt = 0.2
        steps = int(max_time / dt)
        for _ in range(steps):
            pos, vel = rk4_point_mass(pos, vel, dt, gravity, drag, wind)
            if pos[2] <= 0.0 and vel[2] < 0.0:
                break
        return float(np.linalg.norm(pos[:2]))


def _horizontal_closest_approach(pos: np.ndarray, vel: np.ndarray) -> float:
    horizontal_pos = np.array([pos[0], pos[1]])
    horizontal_vel = np.array([vel[0], vel[1]])
    denom = float(np.dot(horizontal_vel, horizontal_vel))
    if denom == 0.0:
        return float(np.linalg.norm(horizontal_pos))
    t = -float(np.dot(horizontal_pos, horizontal_vel)) / denom
    if t < 0.0:
        return float(np.linalg.norm(horizontal_pos))
    closest = horizontal_pos + horizontal_vel * t
    return float(np.linalg.norm(closest))


def _ballistic_range(elevation_rad: float, speed: float, k: float, gravity: float) -> float:
    vx = speed * np.cos(elevation_rad)
    vz = speed * np.sin(elevation_rad)
    x = 0.0
    z = 0.0
    dt = 0.2
    for _ in range(int(200.0 / dt)):
        v = float(np.hypot(vx, vz))
        ax = -k * v * vx
        az = -gravity - k * v * vz
        vx += ax * dt
        vz += az * dt
        x += vx * dt
        z += vz * dt
        if z <= 0.0 and vz < 0.0:
            return x
    return x


def _solve_elevation(target_range: float, speed: float, k: float, gravity: float) -> float:
    low, high = np.deg2rad(1.0), np.deg2rad(60.0)
    if _ballistic_range(high, speed, k, gravity) < target_range:
        high = np.deg2rad(45.0)
    for _ in range(40):
        mid = 0.5 * (low + high)
        if _ballistic_range(mid, speed, k, gravity) < target_range:
            low = mid
        else:
            high = mid
    return 0.5 * (low + high)


def _aim_offsets(config: ThreatConfig, rng, deterministic: bool) -> list[float]:
    offsets: list[float] = []
    for index in range(config.n_attackers):
        if deterministic:
            offsets.append(0.0 if index % 4 != 3 else 2.5 * config.lethal_radius)
        else:
            offsets.append(float(rng.normal(0.0, config.aim_offset_std)))
    return offsets


def spawn_threats(
    config: ThreatConfig,
    env: Environment,
    rng,
    deterministic: bool,
) -> list[Threat]:
    threats: list[Threat] = []
    offsets = _aim_offsets(config, rng, deterministic)
    ballistic_count = int(round(config.n_attackers * config.ballistic_fraction))
    k = 0.5 * env.config.air_density * config.drag_coefficient * config.cross_section / config.mass

    for index in range(config.n_attackers):
        if deterministic:
            kind = "ballistic" if index < ballistic_count else "skimmer"
            azimuth = config.azimuth_deg
            launch_range = config.launch_range
            launch_time = index * config.arrival_interval
        else:
            kind = "ballistic" if rng.random() < config.ballistic_fraction else "skimmer"
            azimuth = config.azimuth_deg + float(rng.normal(0.0, config.azimuth_spread_deg / 2.5))
            launch_range = float(
                np.clip(
                    config.launch_range + rng.normal(0.0, config.launch_range_jitter / 2.5),
                    0.2 * config.launch_range,
                    1.5 * config.launch_range,
                )
            )
            launch_time = index * config.arrival_interval + float(
                rng.uniform(-0.25, 0.25) * config.arrival_interval
            )

        azimuth_rad = np.deg2rad(azimuth)
        direction = np.array([np.cos(azimuth_rad), np.sin(azimuth_rad), 0.0])
        perpendicular = np.array([-np.sin(azimuth_rad), np.cos(azimuth_rad), 0.0])
        offset = offsets[index]
        aim = perpendicular * offset
        aim[2] = 0.0

        launch = direction * launch_range
        altitude = config.skimmer_altitude if kind == "skimmer" else 0.0
        launch[2] = altitude

        horizontal = aim - launch
        horizontal[2] = 0.0
        horizontal_norm = float(np.linalg.norm(horizontal))
        if horizontal_norm == 0.0:
            horizontal = -direction
            horizontal_norm = 1.0
        horizontal_unit = horizontal / horizontal_norm

        if kind == "ballistic":
            distance = float(np.linalg.norm((aim - launch)[:2]))
            elevation = _solve_elevation(distance, config.ballistic_speed, k, env.gravity)
            speed = config.ballistic_speed
            vel = speed * (
                np.cos(elevation) * horizontal_unit + np.sin(elevation) * np.array([0.0, 0.0, 1.0])
            )
        else:
            speed = config.skimmer_speed
            vel = speed * horizontal_unit

        threats.append(
            Threat(
                id=index,
                kind=kind,
                pos=launch,
                vel=vel,
                aim=aim,
                spawn_time=launch_time,
                mass=config.mass,
                cd=config.drag_coefficient,
                area=config.cross_section,
                altitude=altitude,
            )
        )
    return threats
