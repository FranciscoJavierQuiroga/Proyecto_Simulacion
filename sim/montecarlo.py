from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass, field
from statistics import NormalDist

import numpy as np

from .config import SimulationConfig
from .simulation import Simulation


def z_value(confidence: float) -> float:
    return NormalDist().inv_cdf(1.0 - (1.0 - confidence) / 2.0)


def wilson_interval(successes: int, n: int, confidence: float = 0.95) -> tuple[float, float, float]:
    if n <= 0:
        return 0.0, 0.0, 0.0
    p = successes / n
    z = z_value(confidence)
    denominator = 1.0 + z * z / n
    center = (p + z * z / (2.0 * n)) / denominator
    margin = z * np.sqrt(p * (1.0 - p) / n + z * z / (4.0 * n * n)) / denominator
    return float(p), float(max(0.0, center - margin)), float(min(1.0, center + margin))


@dataclass
class LevelResult:
    n_attackers: int
    runs: int
    survivals: int
    survival_rate: float
    ci_low: float
    ci_high: float
    mean_neutralized: float
    mean_impacts: float
    mean_neutralization_rate: float
    deterministic: dict = field(default_factory=dict)


@dataclass
class MonteCarloResult:
    levels: list[LevelResult]
    confidence: float
    runs: int
    sensitivity: list[dict] = field(default_factory=list)

    def to_dict(self) -> dict:
        return {
            "confidence": self.confidence,
            "runs": self.runs,
            "levels": [vars(level) for level in self.levels],
            "sensitivity": self.sensitivity,
        }


def _config_for_run(base: SimulationConfig, n_attackers: int, seed: int, mode: str) -> SimulationConfig:
    data = base.to_dict()
    data["threats"]["n_attackers"] = n_attackers
    data["seed"] = seed
    data["mode"] = mode
    data["dt"] = max(base.dt, 0.1)
    return SimulationConfig.from_dict(data)


def run_level(
    base: SimulationConfig,
    n_attackers: int,
    runs: int,
    progress: Callable[[int, int], None] | None = None,
) -> LevelResult:
    survivals = 0
    neutralized_total = 0.0
    impacts_total = 0.0
    neutralization_rate_total = 0.0
    for index in range(runs):
        config = _config_for_run(base, n_attackers, base.seed + 7919 * (index + 1), "stochastic")
        result = Simulation(config).run(record_frames=False)
        outcome = result.outcome
        if outcome["ship_survived"]:
            survivals += 1
        neutralized_total += outcome["neutralized"]
        impacts_total += outcome["impacts"]
        neutralization_rate_total += outcome["neutralization_rate"]
        if progress is not None:
            progress(index + 1, runs)

    rate, low, high = wilson_interval(survivals, runs, base.confidence)
    deterministic_config = _config_for_run(base, n_attackers, base.seed, "deterministic")
    deterministic = Simulation(deterministic_config).run(record_frames=False).outcome
    return LevelResult(
        n_attackers=n_attackers,
        runs=runs,
        survivals=survivals,
        survival_rate=rate,
        ci_low=low,
        ci_high=high,
        mean_neutralized=neutralized_total / runs,
        mean_impacts=impacts_total / runs,
        mean_neutralization_rate=neutralization_rate_total / runs,
        deterministic=deterministic,
    )


def _set_parameter(config: SimulationConfig, path: str, value: float) -> None:
    parts = path.split(".")
    target = config
    for part in parts[:-1]:
        target = getattr(target, part)
    setattr(target, parts[-1], value)


def run_sensitivity(
    base: SimulationConfig,
    parameter: str,
    values: list[float],
    n_attackers: int,
    runs: int,
    progress: Callable[[int, int], None] | None = None,
) -> list[dict]:
    results: list[dict] = []
    total = runs * len(values)
    for index, value in enumerate(values):
        config = SimulationConfig.from_dict(base.to_dict())
        _set_parameter(config, parameter, value)

        def sub_progress(done: int, _total: int, index: int = index) -> None:
            if progress is not None:
                progress(index * runs + done, total)

        level = run_level(config, n_attackers, runs, progress=sub_progress)
        results.append(
            {
                "parameter": parameter,
                "value": value,
                "survival_rate": level.survival_rate,
                "ci_low": level.ci_low,
                "ci_high": level.ci_high,
                "mean_impacts": level.mean_impacts,
            }
        )
    return results


def run_monte_carlo(
    base: SimulationConfig,
    levels: tuple[int, ...] = (5, 10, 20),
    runs: int | None = None,
    sensitivity: dict | None = None,
) -> MonteCarloResult:
    runs = base.montecarlo_runs if runs is None else runs
    level_results = [run_level(base, n, runs) for n in levels]
    sensitivity_results: list[dict] = []
    if sensitivity:
        sensitivity_results = run_sensitivity(
            base,
            sensitivity["parameter"],
            sensitivity["values"],
            sensitivity.get("n_attackers", levels[-1]),
            sensitivity.get("runs", max(30, runs // 2)),
        )
    return MonteCarloResult(
        levels=level_results,
        confidence=base.confidence,
        runs=runs,
        sensitivity=sensitivity_results,
    )
