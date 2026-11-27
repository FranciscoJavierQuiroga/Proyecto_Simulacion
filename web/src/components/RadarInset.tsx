import { useEffect, useRef } from 'react'
import { indexAt } from '../lib/sim'
import { stateColor } from '../lib/theme'
import { useStore } from '../store/useStore'

const SIZE = 230

export function RadarInset() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const prepared = useStore((state) => state.prepared)
  const time = useStore((state) => state.time)
  const config = useStore((state) => state.config)

  useEffect(() => {
    const element = canvas.current
    if (!element || !prepared || !config || prepared.frames.length === 0) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    element.width = SIZE * dpr
    element.height = SIZE * dpr
    const ctx = element.getContext('2d')
    if (!ctx) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, SIZE, SIZE)

    const cx = SIZE / 2
    const cy = SIZE / 2
    const radius = SIZE / 2 - 12

    const background = ctx.createRadialGradient(cx, cy, 6, cx, cy, radius)
    background.addColorStop(0, 'rgba(9, 40, 61, 0.95)')
    background.addColorStop(1, 'rgba(2, 10, 18, 0.98)')
    ctx.fillStyle = background
    ctx.beginPath()
    ctx.arc(cx, cy, radius, 0, Math.PI * 2)
    ctx.fill()

    ctx.lineWidth = 1
    for (const fraction of [0.25, 0.5, 0.75, 1]) {
      ctx.strokeStyle =
        fraction === 1 ? 'rgba(34, 211, 238, 0.34)' : 'rgba(34, 211, 238, 0.15)'
      ctx.beginPath()
      ctx.arc(cx, cy, radius * fraction, 0, Math.PI * 2)
      ctx.stroke()
    }

    ctx.strokeStyle = 'rgba(34, 211, 238, 0.12)'
    ctx.beginPath()
    ctx.moveTo(cx - radius, cy)
    ctx.lineTo(cx + radius, cy)
    ctx.moveTo(cx, cy - radius)
    ctx.lineTo(cx, cy + radius)
    ctx.stroke()

    const period = Math.max(0.2, config.radar.sweep_period)
    const angle = ((time / period) % 1) * Math.PI * 2 - Math.PI / 2
    const wedge = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius)
    wedge.addColorStop(0, 'rgba(34, 211, 238, 0)')
    wedge.addColorStop(1, 'rgba(34, 211, 238, 0.2)')
    ctx.fillStyle = wedge
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.arc(cx, cy, radius, angle - 0.55, angle)
    ctx.closePath()
    ctx.fill()

    ctx.strokeStyle = 'rgba(103, 232, 249, 0.85)'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.lineTo(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius)
    ctx.stroke()

    const frame = prepared.frames[indexAt(prepared.frames, time)]
    const scale = radius / Math.max(config.radar.max_range, 1000)

    for (const threat of frame.threats.values()) {
      const x = threat.pos[0] * scale
      const y = threat.pos[1] * scale
      if (Math.hypot(x, y) > radius) continue
      ctx.fillStyle = stateColor(threat.state)
      ctx.globalAlpha = 0.22
      ctx.beginPath()
      ctx.arc(cx + x, cy - y, 6.5, 0, Math.PI * 2)
      ctx.fill()
      ctx.globalAlpha = 1
      ctx.beginPath()
      ctx.arc(cx + x, cy - y, 3, 0, Math.PI * 2)
      ctx.fill()
    }

    ctx.fillStyle = '#67e8f9'
    for (const interceptor of frame.interceptors.values()) {
      if (!interceptor.active || !interceptor.launched) continue
      const x = interceptor.pos[0] * scale
      const y = interceptor.pos[1] * scale
      if (Math.hypot(x, y) > radius) continue
      ctx.beginPath()
      ctx.arc(cx + x, cy - y, 1.8, 0, Math.PI * 2)
      ctx.fill()
    }

    ctx.fillStyle = '#e2f8ff'
    ctx.beginPath()
    ctx.moveTo(cx, cy - 6)
    ctx.lineTo(cx + 5, cy + 5)
    ctx.lineTo(cx - 5, cy + 5)
    ctx.closePath()
    ctx.fill()

    ctx.fillStyle = 'rgba(127, 164, 184, 0.75)'
    ctx.font = '9px "JetBrains Mono", monospace'
    ctx.fillText(`${Math.round(config.radar.max_range / 1000)} km`, 10, 16)
  }, [prepared, time, config])

  return (
    <section className="panel radar">
      <canvas ref={canvas} />
      <div className="radar-caption">
        <span>Radar 2D</span>
        <span>barrido {config ? `${config.radar.sweep_period.toFixed(1)} s` : '—'}</span>
      </div>
    </section>
  )
}
