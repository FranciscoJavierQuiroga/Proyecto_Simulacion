import unittest

from sim.config import default_config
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

    def test_all_threats_reach_terminal_state(self):
        config = default_config()
        config.threats.n_attackers = 4
        result = Simulation(config).run(record_frames=False)
        for threat in result.threats:
            self.assertIn(
                threat.state,
                {ThreatState.NEUTRALIZED, ThreatState.IMPACT, ThreatState.PASSED},
            )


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
