import type { ThreatState } from '../api/types'

export const STATE_ORDER: ThreatState[] = [
  'No detectada',
  'Rastreada',
  'Evaluada (inocua)',
  'Evaluada (letal)',
  'Enganchada',
  'Neutralizada',
  'Impacto',
  'Pasada',
]

export const STATE_COLORS: Record<ThreatState, string> = {
  'No detectada': '#64748b',
  Rastreada: '#fbbf24',
  'Evaluada (inocua)': '#38bdf8',
  'Evaluada (letal)': '#fb923c',
  Enganchada: '#e879f9',
  Neutralizada: '#4ade80',
  Impacto: '#ef4444',
  Pasada: '#94a3b8',
}

export const STATE_LABELS: Record<ThreatState, string> = {
  'No detectada': 'No detectada',
  Rastreada: 'Rastreada',
  'Evaluada (inocua)': 'Evaluada (inocua)',
  'Evaluada (letal)': 'Evaluada (letal)',
  Enganchada: 'Enganchada',
  Neutralizada: 'Neutralizada',
  Impacto: 'Impacto',
  Pasada: 'Pasada',
}

export const EVENT_LABELS: Record<string, string> = {
  detected: 'detectada',
  evaluated: 'evaluada',
  engaged: 'enganchada',
  neutralized: 'neutralizada',
  impact: 'impacto',
  passed: 'pasada',
  reengage: 're-enganche',
  failed: 'fallo',
}

export function eventLabel(type: string): string {
  return EVENT_LABELS[type] ?? type
}

export function stateColor(state: string): string {
  return STATE_COLORS[state as ThreatState] ?? '#94a3b8'
}
