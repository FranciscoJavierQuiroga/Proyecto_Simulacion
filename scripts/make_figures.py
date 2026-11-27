from __future__ import annotations

import csv
import json
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
FIGURES = ROOT / "docs" / "figures"
OUTPUT = ROOT / "output"


def validation_figure() -> None:
    path = ROOT / "docs" / "validation_results.csv"
    if not path.exists():
        return
    with path.open(encoding="utf-8") as handle:
        rows = list(csv.DictReader(handle))
    dt = np.array([float(row["dt"]) for row in rows])
    error = np.array([float(row["drag_error_m"]) for row in rows])
    reference = error[-1] * (dt / dt[-1]) ** 4

    plt.figure(figsize=(6.2, 4.2))
    plt.loglog(dt, error, "o-", color="#1f4e79", label="RK4 con arrastre")
    plt.loglog(dt, reference, "--", color="#c55a11", label=r"referencia $\Delta t^4$")
    plt.xlabel(r"Paso de integración $\Delta t$ (s)")
    plt.ylabel("Error máximo de posición (m)")
    plt.title("Validación del integrador RK4")
    plt.grid(True, which="both", alpha=0.3)
    plt.legend()
    plt.tight_layout()
    plt.savefig(FIGURES / "validation.png", dpi=150)
    plt.close()


def survival_figure() -> None:
    path = OUTPUT / "montecarlo.json"
    if not path.exists():
        return
    data = json.loads(path.read_text(encoding="utf-8"))
    levels = data["levels"]
    n = np.array([level["n_attackers"] for level in levels])
    p = np.array([level["survival_rate"] for level in levels])
    low = np.array([level["ci_low"] for level in levels])
    high = np.array([level["ci_high"] for level in levels])
    det = np.array([1.0 if level["deterministic"]["impacts"] == 0 else 0.0 for level in levels])

    plt.figure(figsize=(6.2, 4.2))
    plt.errorbar(
        n, p * 100, yerr=[np.clip((p - low) * 100, 0, None), np.clip((high - p) * 100, 0, None)],
        fmt="o-", capsize=5, color="#1f4e79", label="Estocástico (IC 95 %)",
    )
    plt.plot(n, det * 100, "s--", color="#548235", label="Determinístico")
    plt.ylim(-5, 105)
    plt.xlabel(r"Saturación $N_a$ (número de atacantes)")
    plt.ylabel("Supervivencia del buque (%)")
    plt.title("Supervivencia vs saturación (100 corridas/nivel)")
    plt.xticks(n)
    plt.grid(True, alpha=0.3)
    plt.legend(loc="lower left")
    plt.tight_layout()
    plt.savefig(FIGURES / "survival_vs_na.png", dpi=150)
    plt.close()


def sensitivity_figure() -> None:
    path = OUTPUT / "sensitivity.json"
    if not path.exists():
        path = OUTPUT / "sensitivity_interceptors.json"
    if not path.exists():
        return
    rows = json.loads(path.read_text(encoding="utf-8"))
    values = np.array([row["value"] for row in rows])
    p = np.array([row["survival_rate"] for row in rows])
    low = np.array([row["ci_low"] for row in rows])
    high = np.array([row["ci_high"] for row in rows])

    plt.figure(figsize=(6.2, 4.2))
    plt.errorbar(
        values, p * 100, yerr=[np.clip((p - low) * 100, 0, None), np.clip((high - p) * 100, 0, None)],
        fmt="o-", capsize=5, color="#7030a0",
    )
    plt.ylim(-5, 105)
    plt.xlabel("Número de interceptores disponibles")
    plt.ylabel("Supervivencia del buque (%)")
    plt.title(r"Sensibilidad de la supervivencia ($N_a=20$, 40 corridas)")
    plt.grid(True, alpha=0.3)
    plt.tight_layout()
    plt.savefig(FIGURES / "sensitivity_interceptors.png", dpi=150)
    plt.close()


def main() -> None:
    FIGURES.mkdir(parents=True, exist_ok=True)
    validation_figure()
    survival_figure()
    sensitivity_figure()
    print(f"Figuras generadas en {FIGURES}")


if __name__ == "__main__":
    main()
