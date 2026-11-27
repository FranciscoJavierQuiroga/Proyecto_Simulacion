import numpy as np


def rk4_step(pos, vel, dt, accel):
    k1p = vel
    k1v = accel(pos, vel)
    k2p = vel + 0.5 * dt * k1v
    k2v = accel(pos + 0.5 * dt * k1p, k2p)
    k3p = vel + 0.5 * dt * k2v
    k3v = accel(pos + 0.5 * dt * k2p, k3p)
    k4p = vel + dt * k3v
    k4v = accel(pos + dt * k3p, k4p)
    new_pos = pos + (dt / 6.0) * (k1p + 2.0 * k2p + 2.0 * k3p + k4p)
    new_vel = vel + (dt / 6.0) * (k1v + 2.0 * k2v + 2.0 * k3v + k4v)
    return new_pos, new_vel


def rk4_point_mass(pos, vel, dt, gravity, drag_factor, wind):
    x, y, z = float(pos[0]), float(pos[1]), float(pos[2])
    vx, vy, vz = float(vel[0]), float(vel[1]), float(vel[2])
    wx, wy, wz = float(wind[0]), float(wind[1]), float(wind[2])
    k = float(drag_factor)

    def acc(px, py, pz, ux, uy, uz):
        rx, ry, rz = ux - wx, uy - wy, uz - wz
        speed = (rx * rx + ry * ry + rz * rz) ** 0.5
        return (-k * speed * rx, -k * speed * ry, -gravity - k * speed * rz)

    k1x, k1y, k1z = vx, vy, vz
    a1x, a1y, a1z = acc(x, y, z, vx, vy, vz)
    k2x, k2y, k2z = vx + 0.5 * dt * a1x, vy + 0.5 * dt * a1y, vz + 0.5 * dt * a1z
    a2x, a2y, a2z = acc(
        x + 0.5 * dt * k1x, y + 0.5 * dt * k1y, z + 0.5 * dt * k1z,
        k2x, k2y, k2z,
    )
    k3x, k3y, k3z = vx + 0.5 * dt * a2x, vy + 0.5 * dt * a2y, vz + 0.5 * dt * a2z
    a3x, a3y, a3z = acc(
        x + 0.5 * dt * k2x, y + 0.5 * dt * k2y, z + 0.5 * dt * k2z,
        k3x, k3y, k3z,
    )
    k4x, k4y, k4z = vx + dt * a3x, vy + dt * a3y, vz + dt * a3z
    a4x, a4y, a4z = acc(
        x + dt * k3x, y + dt * k3y, z + dt * k3z,
        k4x, k4y, k4z,
    )

    nx = x + (dt / 6.0) * (k1x + 2.0 * k2x + 2.0 * k3x + k4x)
    ny = y + (dt / 6.0) * (k1y + 2.0 * k2y + 2.0 * k3y + k4y)
    nz = z + (dt / 6.0) * (k1z + 2.0 * k2z + 2.0 * k3z + k4z)
    nvx = vx + (dt / 6.0) * (a1x + 2.0 * a2x + 2.0 * a3x + a4x)
    nvy = vy + (dt / 6.0) * (a1y + 2.0 * a2y + 2.0 * a3y + a4y)
    nvz = vz + (dt / 6.0) * (a1z + 2.0 * a2z + 2.0 * a3z + a4z)
    return np.array([nx, ny, nz]), np.array([nvx, nvy, nvz])


def analytic_projectile(pos0, vel0, gravity, t):
    g = np.array([0.0, 0.0, -gravity])
    pos = pos0 + vel0 * t + 0.5 * g * t * t
    vel = vel0 + g * t
    return pos, vel
