from __future__ import annotations

import argparse
import csv
import json
from pathlib import Path

from sim.config import SimulationConfig, default_config
from sim.montecarlo import run_monte_carlo
from sim.simulation import Simulation


def load_config(path: str | None) -> SimulationConfig:
    if path:
        return SimulationConfig.load(path)
    return default_config()


def run_simulation(config: SimulationConfig, output: Path | None) -> None:
    result = Simulation(config).run(record_frames=True)
    outcome = result.outcome
    print("Resultado de la corrida")
    for key, value in outcome.items():
        print(f"  {key}: {value}")
    print("\nEventos")
    for event in result.events:
        print(f"  t={event['t']:>7.2f}  {event['type']:<12} amenaza={event['threat']}  {event['detail']}")
    if output:
        output.mkdir(parents=True, exist_ok=True)
        (output / "events.json").write_text(
            json.dumps(result.events, indent=2, ensure_ascii=False), encoding="utf-8"
        )
        (output / "outcome.json").write_text(
            json.dumps(outcome, indent=2, ensure_ascii=False), encoding="utf-8"
        )
        print(f"\nSalidas escritas en {output}")


def run_mc(config: SimulationConfig, runs: int | None, output: Path | None, sensitivity: bool) -> None:
    sensitivity_spec = None
    if sensitivity:
        sensitivity_spec = {
            "parameter": "interceptor.count",
            "values": [8.0, 12.0, 16.0, 20.0, 24.0],
            "n_attackers": 20,
            "runs": 40,
        }
    mc = run_monte_carlo(config, levels=(5, 10, 20), runs=runs, sensitivity=sensitivity_spec)
    print(f"Monte Carlo: {mc.runs} corridas por nivel, confianza {mc.confidence:.2f}")
    print(f"{'N_a':>5} {'superv.':>9} {'IC inf':>8} {'IC sup':>8} {'neut.':>8} {'impactos':>9} {'det.imp':>8}")
    for level in mc.levels:
        print(
            f"{level.n_attackers:>5} {level.survival_rate:>9.3f} {level.ci_low:>8.3f} "
            f"{level.ci_high:>8.3f} {level.mean_neutralized:>8.2f} {level.mean_impacts:>9.2f} "
            f"{level.deterministic['impacts']:>8}"
        )
    if mc.sensitivity:
        print("\nAnalisis de sensibilidad (interceptor.count, N_a=20)")
        for row in mc.sensitivity:
            print(
                f"  interceptores={row['value']:>4.0f}  superv={row['survival_rate']:.3f} "
                f"IC=[{row['ci_low']:.3f},{row['ci_high']:.3f}] impactos={row['mean_impacts']:.2f}"
            )
    if output:
        output.mkdir(parents=True, exist_ok=True)
        (output / "montecarlo.json").write_text(
            json.dumps(mc.to_dict(), indent=2, ensure_ascii=False), encoding="utf-8"
        )
        if mc.sensitivity:
            (output / "sensitivity.json").write_text(
                json.dumps(mc.sensitivity, indent=2, ensure_ascii=False), encoding="utf-8"
            )
        with (output / "montecarlo.csv").open("w", newline="", encoding="utf-8") as handle:
            writer = csv.writer(handle)
            writer.writerow(
                ["n_attackers", "runs", "survivals", "survival_rate", "ci_low", "ci_high",
                 "mean_neutralized", "mean_impacts", "mean_neutralization_rate"]
            )
            for level in mc.levels:
                writer.writerow(
                    [level.n_attackers, level.runs, level.survivals, level.survival_rate,
                     level.ci_low, level.ci_high, level.mean_neutralized, level.mean_impacts,
                     level.mean_neutralization_rate]
                )
        print(f"\nSalidas escritas en {output}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Simulacion Cupula de Hierro Naval")
    parser.add_argument("--config", default="configs/default.json")
    parser.add_argument("--mode", choices=["deterministic", "stochastic"], default=None)
    parser.add_argument("--seed", type=int, default=None)
    parser.add_argument("--na", type=int, default=None, help="numero de atacantes")
    parser.add_argument("--cli", action="store_true", help="corrida unica sin interfaz")
    parser.add_argument("--mc", action="store_true", help="Monte Carlo sin interfaz")
    parser.add_argument("--runs", type=int, default=None)
    parser.add_argument("--sensitivity", action="store_true")
    parser.add_argument("--out", default=None)
    args = parser.parse_args()

    config = load_config(args.config if Path(args.config).exists() else None)
    if args.mode:
        config.mode = args.mode
    if args.seed is not None:
        config.seed = args.seed
    if args.na is not None:
        config.threats.n_attackers = args.na
    output = Path(args.out) if args.out else None

    if args.mc:
        run_mc(config, args.runs, output, args.sensitivity)
    else:
        run_simulation(config, output)


if __name__ == "__main__":
    main()
