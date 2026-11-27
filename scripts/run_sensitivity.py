from __future__ import annotations

import json
from pathlib import Path

from sim.config import SimulationConfig
from sim.montecarlo import run_sensitivity

ROOT = Path(__file__).resolve().parents[1]


def main() -> None:
    config = SimulationConfig.load(ROOT / "configs" / "default.json")
    rows = run_sensitivity(
        config,
        parameter="interceptor.count",
        values=[8.0, 12.0, 16.0, 20.0, 24.0],
        n_attackers=20,
        runs=40,
    )
    output = ROOT / "output"
    output.mkdir(parents=True, exist_ok=True)
    (output / "sensitivity_interceptors.json").write_text(
        json.dumps(rows, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    for row in rows:
        print(
            f"N_int={row['value']:>4.0f}  superv={row['survival_rate']:.3f}  "
            f"IC=[{row['ci_low']:.3f},{row['ci_high']:.3f}]  impactos={row['mean_impacts']:.2f}"
        )
    print(f"Resultados escritos en {output / 'sensitivity_interceptors.json'}")


if __name__ == "__main__":
    main()
