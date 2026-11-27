import unittest

import numpy as np

from sim.config import default_config
from sim.interceptor import Interceptor
from sim.montecarlo import wilson_interval
from sim.simulation import Simulation
from sim.state_machine import (
    InvalidTransition,
    ThreatState,
    transition,
)
from sim.validation import validate_integrator


class IntegratorTests(unittest.TestCase):
    def test_vacuum_matches_analytic(self):
        rows = validate_integrator(dt_values=(0.05,), t_end=12.0)
        self.assertLess(rows[0]["vacuum_error_m"], 1e-6)

    def test_fourth_order_convergence(self):
        rows = validate_integrator(dt_values=(0.2, 0.1, 0.05))
        orders = [float(row["observed_order"]) for row in rows if row["observed_order"]]
        self.assertTrue(orders)
        for order in orders:
            self.assertGreater(order, 3.0)
            self.assertLess(order, 5.0)


class StateMachineTests(unittest.TestCase):
    def _threat(self):
        return type("Dummy", (), {"id": 0, "state": ThreatState.UNDETECTED})()

    def test_full_chain_with_reengagement(self):
        threat = self._threat()
        chain = [
            ThreatState.TRACKED,
            ThreatState.EVALUATED_LETHAL,
            ThreatState.ENGAGED,
            ThreatState.EVALUATED_LETHAL,
            ThreatState.ENGAGED,
            ThreatState.NEUTRALIZED,
        ]
        for state in chain:
            transition(threat, state)
        self.assertEqual(threat.state, ThreatState.NEUTRALIZED)

    def test_invalid_transition_raises(self):
        threat = self._threat()
        with self.assertRaises(InvalidTransition):
            transition(threat, ThreatState.NEUTRALIZED)


class SimulationTests(unittest.TestCase):
    def test_deterministic_is_reproducible(self):
        config = default_config()
        config.mode = "deterministic"
        config.threats.n_attackers = 5
        first = Simulation(config).run(record_frames=False).outcome
        second = Simulation(config).run(record_frames=False).outcome
        self.assertEqual(first, second)

    def test_stochastic_seed_is_reproducible(self):
        config = default_config()
        config.mode = "stochastic"
        config.seed = 123
        config.threats.n_attackers = 8
        first = Simulation(config).run(record_frames=False).outcome
        second = Simulation(config).run(record_frames=False).outcome
        self.assertEqual(first, second)

    def test_frames_have_threats(self):
        config = default_config()
        config.threats.n_attackers = 3
        result = Simulation(config).run(record_frames=True)
        self.assertGreater(len(result.frames), 0)
        self.assertIn("threats", result.frames[0])
        self.assertIn("interceptors", result.frames[0])

    def test_frames_include_engagement_telemetry(self):
        config = default_config()
        config.mode = "deterministic"
        config.threats.n_attackers = 4
        result = Simulation(config).run(record_frames=True)
        seen_tti = False
        for frame in result.frames:
            for threat in frame["threats"]:
                for key in ("tti", "engaged_by", "range_m", "speed"):
                    self.assertIn(key, threat)
                if threat["tti"] is not None:
                    self.assertGreaterEqual(threat["tti"], 0.0)
                    seen_tti = True
        self.assertTrue(seen_tti)

    def test_interceptor_frames_include_velocity(self):
        config = default_config()
        config.mode = "deterministic"
        config.threats.n_attackers = 4
        result = Simulation(config).run(record_frames=True)
        launched = [
            interceptor
            for frame in result.frames
            for interceptor in frame["interceptors"]
            if interceptor["launched"]
        ]
        self.assertTrue(launched)
        self.assertEqual(len(launched[0]["vel"]), 3)

    def test_interceptor_detonates_when_paths_cross_between_steps(self):
        config = default_config()
        config.mode = "deterministic"
        config.interceptor.speed = 1000.0
        config.interceptor.max_accel = 0.1
        config.interceptor.kill_radius = 35.0
        simulation = Simulation(config)
        target = simulation.threats[0]
        target.pos = np.array([0.0, -100.0, 0.0])
        target.lethal = True
        transition(target, ThreatState.TRACKED)
        transition(target, ThreatState.EVALUATED_LETHAL)
        transition(target, ThreatState.ENGAGED)

        interceptor = Interceptor(
            id=0,
            target_id=target.id,
            launch_time=0.0,
            pos=np.zeros(3),
            vel=np.array([1000.0, 0.0, 0.0]),
            launched=True,
            flight_start=0.0,
        )
        simulation.interceptors.append(interceptor)
        previous_threat_positions = {
            target.id: np.array([100.0, 100.0, 0.0]),
        }

        simulation._advance_interceptors(0.1, 0.1, previous_threat_positions)

        self.assertEqual(target.state, ThreatState.NEUTRALIZED)
        self.assertFalse(target.active)
        self.assertFalse(interceptor.active)

    def test_default_fuse_stops_interceptor_from_returning_after_close_pass(self):
        config = default_config()
        config.interceptor.kill_probability = 1.0
        result = Simulation(config).run(record_frames=False)
        reengagements = [event for event in result.events if event["type"] == "reengage"]
        self.assertEqual(reengagements, [])

    def test_all_threats_reach_terminal_state(self):
        config = default_config()
        config.threats.n_attackers = 4
        result = Simulation(config).run(record_frames=False)
        for threat in result.threats:
            self.assertIn(
                threat.state,
                {ThreatState.NEUTRALIZED, ThreatState.IMPACT, ThreatState.PASSED},
            )

    def test_ship_hit_radius_controls_skimmer_impact(self):
        config = default_config()
        config.threats.lethal_radius = 450.0
        config.threats.ship_hit_radius = 90.0
        simulation = Simulation(config)
        threat = simulation.threats[0]
        threat.kind = "skimmer"
        threat.pos = np.array([200.0, 0.0, 15.0])
        threat.vel = np.array([-300.0, 0.0, 0.0])
        threat.lethal = True
        transition(threat, ThreatState.TRACKED)
        transition(threat, ThreatState.EVALUATED_LETHAL)

        simulation._terminal_checks(1.0)

        self.assertTrue(threat.active)
        self.assertEqual(threat.state, ThreatState.EVALUATED_LETHAL)

        threat.pos = np.array([80.0, 0.0, 15.0])
        simulation._terminal_checks(2.0)
        self.assertEqual(threat.state, ThreatState.IMPACT)

    def test_fire_control_and_snapshot_tti_use_ship_hit_radius(self):
        config = default_config()
        config.fire_control.tti_max = 6.0
        config.threats.lethal_radius = 450.0
        config.threats.ship_hit_radius = 90.0
        simulation = Simulation(config)
        threat = simulation.threats[0]
        threat.spawn_time = 0.0
        threat.pos = np.array([1000.0, 0.0, 0.0])
        threat.vel = np.array([-100.0, 0.0, 0.0])
        transition(threat, ThreatState.TRACKED)
        transition(threat, ThreatState.EVALUATED_LETHAL)

        simulation._fire_control(0.0)

        self.assertEqual(simulation.interceptors, [])
        snapshot = simulation._snapshot(0.0)
        snapshot_threat = next(row for row in snapshot["threats"] if row["id"] == threat.id)
        self.assertEqual(snapshot_threat["tti"], 9.1)


class MonteCarloTests(unittest.TestCase):
    def test_wilson_interval_properties(self):
        p, low, high = wilson_interval(50, 100)
        self.assertAlmostEqual(p, 0.5)
        self.assertLessEqual(0.0, low)
        self.assertLessEqual(low, p)
        self.assertLessEqual(p, high)
        self.assertLessEqual(high, 1.0)

    def test_wilson_empty_sample(self):
        self.assertEqual(wilson_interval(0, 0), (0.0, 0.0, 0.0))


if __name__ == "__main__":
    unittest.main()
