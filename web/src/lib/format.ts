const numberFormatter = new Intl.NumberFormat('es-CO', {
  maximumFractionDigits: 0,
})

const decimalFormatter = new Intl.NumberFormat('es-CO', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})

export function fmtInt(value: number): string {
  return numberFormatter.format(Math.round(value))
}

export function fmtNum(value: number, digits = 1): string {
  return new Intl.NumberFormat('es-CO', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value)
}

export function fmtPct(value: number, digits = 1): string {
  return `${fmtNum(value * 100, digits)}%`
}

export function fmtTime(value: number): string {
  if (!Number.isFinite(value)) return '0.0 s'
  return `${decimalFormatter.format(value)} s`
}

export function fmtDuration(value: number): string {
  const total = Math.max(0, Math.round(value))
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${minutes}:${seconds.toString().padStart(2, '0')}`
}

export function fmtMeters(value: number): string {
  if (!Number.isFinite(value)) return '—'
  if (value >= 1000) return `${fmtNum(value / 1000, 1)} km`
  return `${fmtNum(value, 0)} m`
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}
