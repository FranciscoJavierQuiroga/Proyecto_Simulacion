from __future__ import annotations

import csv
from pathlib import Path

import numpy as np

from .integrator import analytic_projectile, rk4_point_mass


def _initial_velocity(speed: float, angle_deg: float) -> np.ndarray:
    angle = np.deg2rad(angle_deg)
    return np.array([speed * np.cos(angle), 0.0, speed * np.sin(angle)])


def vacuum_max_error(
    dt: float, t_end: float, speed: float, angle_deg: float, gravity: float
) -> float:
    initial_vel = _initial_velocity(speed, angle_deg)
    pos = np.zeros(3)
    vel = initial_vel.copy()
    wind = np.zeros(3)
    t = 0.0
    max_error = 0.0
    steps = int(round(t_end / dt))
    for _ in range(steps):
        pos, vel = rk4_point_mass(pos, vel, dt, gravity, 0.0, wind)
        t += dt
        exact_pos, _ = analytic_projectile(np.zeros(3), initial_vel, gravity, t)
        max_error = max(max_error, float(np.linalg.norm(pos - exact_pos)))
    return max_error


def drag_max_error(
    dt: float,
    t_end: float,
    speed: float,
    angle_deg: float,
    gravity: float,
    drag_factor: float,
    substeps: int = 16,
) -> float:
    initial_vel = _initial_velocity(speed, angle_deg)
    wind = np.zeros(3)
    dt_ref = dt / substeps
    pos = np.zeros(3)
    vel = initial_vel.copy()
    ref_pos = np.zeros(3)
    ref_vel = initial_vel.copy()
    max_error = 0.0
    steps = int(round(t_end / dt))
    for _ in range(steps):
        pos, vel = rk4_point_mass(pos, vel, dt, gravity, drag_factor, wind)
        for _ in range(substeps):
            ref_pos, ref_vel = rk4_point_mass(ref_pos, ref_vel, dt_ref, gravity, drag_factor, wind)
        max_error = max(max_error, float(np.linalg.norm(pos - ref_pos)))
    return max_error


def validate_integrator(
    dt_values: tuple[float, ...] = (0.4, 0.2, 0.1, 0.05, 0.025),
    t_end: float = 12.0,
    speed: float = 200.0,
    angle_deg: float = 45.0,
    gravity: float = 9.80665,
    drag_factor: float = 2.0e-4,
) -> list[dict]:
    rows: list[dict] = []
    previous_error: float | None = None
    previous_dt: float | None = None
    for dt in dt_values:
        vacuum = vacuum_max_error(dt, t_end, speed, angle_deg, gravity)
        drag = drag_max_error(dt, t_end, speed, angle_deg, gravity, drag_factor)
        order = ""
        if previous_error is not None and previous_dt is not None and drag > 0.0:
            order = f"{np.log(previous_error / drag) / np.log(previous_dt / dt):.2f}"
        rows.append(
            {"dt": dt, "vacuum_error_m": vacuum, "drag_error_m": drag, "observed_order": order}
        )
        previous_error = drag
        previous_dt = dt
    return rows


def recommended_dt(rows: list[dict], tolerance: float = 1.0) -> float | None:
    candidates = [row["dt"] for row in rows if row["drag_error_m"] <= tolerance]
    return max(candidates) if candidates else None


def main() -> None:
    rows = validate_integrator()
    print(f"{'dt (s)':>8} {'vacio (m)':>14} {'con arrastre (m)':>18} {'orden':>8}")
    for row in rows:
        print(
            f"{row['dt']:>8} {row['vacuum_error_m']:>14.3e} "
            f"{row['drag_error_m']:>18.3e} {str(row['observed_order']):>8}"
        )
    dt_ok = recommended_dt(rows, tolerance=1.0)
    print(f"\nMayor dt con error de arrastre <= 1 m: {dt_ok} s")
    output = Path("docs/validation_results.csv")
    output.parent.mkdir(parents=True, exist_ok=True)
    with output.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(
            handle, fieldnames=["dt", "vacuum_error_m", "drag_error_m", "observed_order"]
        )
        writer.writeheader()
        writer.writerows(rows)
    print(f"Resultados guardados en {output}")


if __name__ == "__main__":
    main()
