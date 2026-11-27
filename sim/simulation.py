from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np

from .config import SimulationConfig
from .environment import Environment
from .fire_control import engagement_tti, time_to_impact
from .interceptor import Interceptor
from .radar import Radar
from .state_machine import TERMINAL_STATES, ThreatState, transition
from .threat import Threat, spawn_threats

TRACK_STATES = {
    ThreatState.TRACKED,
    ThreatState.EVALUATED_INNOCUOUS,
    ThreatState.EVALUATED_LETHAL,
    ThreatState.ENGAGED,
}


def _segment_point_distance(start: np.ndarray, end: np.ndarray, point: np.ndarray) -> float:
    segment = end - start
    denominator = float(np.dot(segment, segment))
    if denominator == 0.0:
        return float(np.linalg.norm(point - start))
    projection = float(np.dot(point - start, segment)) / denominator
    projection = min(1.0, max(0.0, projection))
    closest = start + projection * segment
    return float(np.linalg.norm(point - closest))


@dataclass
class SimulationResult:
    config: SimulationConfig
    threats: list[Threat]
    interceptors: list[Interceptor]
    frames: list[dict]
    events: list[dict]
    outcome: dict
    environment: Environment


class Simulation:
    def __init__(self, config: SimulationConfig):
        self.config = config
        self.deterministic = config.deterministic
        self.rng = np.random.default_rng(config.seed)
        self.environment = Environment.sample(config.environment, self.rng, self.deterministic)
        self.radar = Radar(config.radar, self.environment)
        self.threats = spawn_threats(config.threats, self.environment, self.rng, self.deterministic)
        self.interceptors: list[Interceptor] = []
        self.false_tracks: list[float] = []
        self.events: list[dict] = []
        self.frames: list[dict] = []
        self._next_interceptor_id = 0
        self._next_sweep = 0.0
        self._next_frame = 0.0

    def run(self, record_frames: bool = True) -> SimulationResult:
        cfg = self.config
        dt = cfg.dt
        total_steps = int(round(cfg.t_end / dt))
        for step in range(total_steps + 1):
            t = step * dt
            previous_threat_positions = {
                threat.id: threat.pos.copy() for threat in self.threats
            }
            self._advance_threats(t, dt)
            self._terminal_checks(t)
            self._radar_sweep(t)
            self._evaluate_tracks(t)
            self._fire_control(t)
            self._advance_interceptors(t, dt, previous_threat_positions)
            if record_frames and t + 1e-9 >= self._next_frame:
                self.frames.append(self._snapshot(t))
                self._next_frame += cfg.frame_interval
            if self._all_resolved(t):
                break
        return self._result()

    def _all_resolved(self, t: float) -> bool:
        for threat in self.threats:
            if threat.spawn_time > t:
                return False
            if threat.state not in TERMINAL_STATES:
                return False
        return True

    def _advance_threats(self, t: float, dt: float) -> None:
        for threat in self.threats:
            if not threat.active or threat.state in TERMINAL_STATES:
                continue
            if t < threat.spawn_time:
                continue
            threat.update(dt, self.environment)

    def _terminal_checks(self, t: float) -> None:
        ship_radius = self.config.threats.ship_hit_radius
        for threat in self.threats:
            if not threat.active or threat.state in TERMINAL_STATES:
                continue
            if t < threat.spawn_time:
                continue
            horizontal = float(np.linalg.norm(threat.pos[:2]))
            if threat.kind == "skimmer":
                if horizontal <= ship_radius:
                    self._finish_threat(threat, t, hit=True)
                    continue
                moving_away = float(np.dot(threat.pos[:2], threat.vel[:2])) > 0.0
                if moving_away and horizontal > ship_radius:
                    self._finish_threat(threat, t, hit=False)
            else:
                if threat.pos[2] <= 0.0 and threat.vel[2] < 0.0:
                    self._finish_threat(threat, t, hit=horizontal <= ship_radius)

    def _finish_threat(self, threat: Threat, t: float, hit: bool) -> None:
        if threat.state in TERMINAL_STATES:
            return
        if hit and threat.lethal:
            transition(threat, ThreatState.IMPACT)
            self._event(t, "impact", threat.id)
        else:
            transition(threat, ThreatState.PASSED)
            self._event(t, "passed", threat.id)
        threat.terminal_time = t
        threat.active = False

    def _radar_sweep(self, t: float) -> None:
        if t + 1e-9 < self._next_sweep:
            return
        self._next_sweep += self.config.radar.sweep_period
        self.false_tracks = [expiry for expiry in self.false_tracks if expiry > t]
        tracked = sum(1 for th in self.threats if th.state in TRACK_STATES)
        capacity_left = self.config.radar.capacity - tracked - len(self.false_tracks)
        for threat in self.threats:
            if capacity_left <= 0:
                break
            if not threat.active or threat.state != ThreatState.UNDETECTED:
                continue
            if t < threat.spawn_time:
                continue
            if self.radar.detects(threat, self.rng, self.deterministic):
                transition(threat, ThreatState.TRACKED)
                threat.detected_at = t
                capacity_left -= 1
                self._event(t, "detected", threat.id, f"{threat.kind}")
        clutter = self.radar.clutter_count(self.rng, self.deterministic)
        for _ in range(clutter):
            if len(self.false_tracks) >= self.config.radar.capacity:
                break
            self.false_tracks.append(t + float(self.rng.uniform(2.0, 5.0)))

    def _evaluate_tracks(self, t: float) -> None:
        eval_time = self.config.fire_control.evaluation_time
        lethal_radius = self.config.threats.lethal_radius
        for threat in self.threats:
            if not threat.active or threat.state != ThreatState.TRACKED:
                continue
            if threat.detected_at < 0.0 or t - threat.detected_at < eval_time:
                continue
            distance = threat.predicted_impact_distance(self.environment)
            threat.lethal = distance <= lethal_radius
            target = ThreatState.EVALUATED_LETHAL if threat.lethal else ThreatState.EVALUATED_INNOCUOUS
            transition(threat, target)
            threat.evaluated_at = t
            self._event(
                t,
                "evaluated",
                threat.id,
                f"letal={threat.lethal} cpa={distance:.0f}m",
            )

    def _fire_control(self, t: float) -> None:
        fc = self.config.fire_control
        ic = self.config.interceptor
        ship_radius = self.config.threats.ship_hit_radius
        used = len(self.interceptors)
        for threat in self.threats:
            if not threat.active or threat.state != ThreatState.EVALUATED_LETHAL:
                continue
            tti = engagement_tti(threat, fc, ship_radius)
            if tti is None:
                continue
            if used + fc.salvo > ic.count:
                continue
            first_id = -1
            for _ in range(fc.salvo):
                interceptor = Interceptor(
                    id=self._next_interceptor_id,
                    target_id=threat.id,
                    launch_time=t + fc.latency,
                    pos=np.zeros(3),
                    vel=np.zeros(3),
                )
                if first_id < 0:
                    first_id = interceptor.id
                self._next_interceptor_id += 1
                used += 1
                self.interceptors.append(interceptor)
            transition(threat, ThreatState.ENGAGED)
            threat.engaged_at = t
            threat.engaged_by = first_id
            threat.interceptors_fired += fc.salvo
            self._event(t, "engaged", threat.id, f"tti={tti:.1f}s")

    def _advance_interceptors(
        self,
        t: float,
        dt: float,
        previous_threat_positions: dict[int, np.ndarray],
    ) -> None:
        ic = self.config.interceptor
        kill_radius = ic.kill_radius
        for interceptor in self.interceptors:
            if not interceptor.active:
                continue
            target = self.threats[interceptor.target_id]
            if target.state in TERMINAL_STATES:
                interceptor.active = False
                continue
            previous = interceptor.pos.copy()
            interceptor.update(dt, t, target.pos, ic)
            if not interceptor.launched:
                continue
            relative_start = previous - previous_threat_positions[target.id]
            relative_end = interceptor.pos - target.pos
            distance = _segment_point_distance(relative_start, relative_end, np.zeros(3))
            if distance <= kill_radius:
                kill = True if self.deterministic else bool(
                    self.rng.random() < ic.kill_probability
                )
                if kill:
                    if target.state in (ThreatState.ENGAGED, ThreatState.EVALUATED_LETHAL):
                        transition(target, ThreatState.NEUTRALIZED)
                    target.terminal_time = t
                    target.active = False
                    interceptor.active = False
                    self._event(t, "neutralized", target.id)
                else:
                    interceptor.active = False
                    interceptor.failed = True
                    self._event(t, "failed", target.id, "detonacion de proximidad sin neutralizacion")
                    self._reengage(target, t)
            elif interceptor.failed:
                interceptor.active = False
                self._reengage(target, t)

    def _reengage(self, target: Threat, t: float) -> None:
        if target.state == ThreatState.ENGAGED:
            transition(target, ThreatState.EVALUATED_LETHAL)
            target.engaged_by = -1
            self._event(t, "reengage", target.id)

    def _snapshot(self, t: float) -> dict:
        threats = []
        for threat in self.threats:
            if t + 1e-9 < threat.spawn_time:
                continue
            tti: float | None = None
            if threat.active and threat.state not in TERMINAL_STATES:
                candidate = time_to_impact(threat, self.config.threats.ship_hit_radius)
                tti = round(candidate, 2) if np.isfinite(candidate) else None
            threats.append(
                {
                    "id": threat.id,
                    "kind": threat.kind,
                    "pos": [round(float(value), 2) for value in threat.pos],
                    "vel": [round(float(value), 2) for value in threat.vel],
                    "state": threat.state.value,
                    "lethal": bool(threat.lethal),
                    "active": bool(threat.active),
                    "tti": tti,
                    "engaged_by": int(threat.engaged_by),
                    "range_m": round(float(np.linalg.norm(threat.pos[:2])), 2),
                    "speed": round(float(np.linalg.norm(threat.vel)), 2),
                }
            )
        interceptors = []
        for interceptor in self.interceptors:
            if not interceptor.active and not interceptor.launched:
                continue
            interceptors.append(
                {
                    "id": interceptor.id,
                    "target": interceptor.target_id,
                    "pos": [round(float(value), 2) for value in interceptor.pos],
                    "vel": [round(float(value), 2) for value in interceptor.vel],
                    "active": bool(interceptor.active),
                    "launched": bool(interceptor.launched),
                }
            )
        return {"t": round(float(t), 3), "threats": threats, "interceptors": interceptors}

    def _event(self, t: float, kind: str, threat_id: int, detail: str = "") -> None:
        self.events.append(
            {"t": round(float(t), 3), "type": kind, "threat": threat_id, "detail": detail}
        )

    def _result(self) -> SimulationResult:
        impacts = sum(1 for th in self.threats if th.state == ThreatState.IMPACT)
        neutralized = sum(1 for th in self.threats if th.state == ThreatState.NEUTRALIZED)
        passed = sum(1 for th in self.threats if th.state == ThreatState.PASSED)
        lethal_total = sum(1 for th in self.threats if th.lethal)
        innocuous = sum(1 for th in self.threats if not th.lethal)
        survival = 1.0 if impacts == 0 else 0.0
        neutralization_rate = neutralized / lethal_total if lethal_total > 0 else 1.0
        outcome = {
            "n_attackers": len(self.threats),
            "lethal": lethal_total,
            "innocuous": innocuous,
            "neutralized": neutralized,
            "impacts": impacts,
            "passed": passed,
            "ship_survived": impacts == 0,
            "survival": survival,
            "neutralization_rate": neutralization_rate,
            "interceptors_fired": len(self.interceptors),
            "interceptors_remaining": self.config.interceptor.count - len(self.interceptors),
            "duration": self.config.t_end,
        }
        return SimulationResult(
            config=self.config,
            threats=self.threats,
            interceptors=self.interceptors,
            frames=self.frames,
            events=self.events,
            outcome=outcome,
            environment=self.environment,
        )


def run_once(config: SimulationConfig, record_frames: bool = False) -> SimulationResult:
    return Simulation(config).run(record_frames=record_frames)
