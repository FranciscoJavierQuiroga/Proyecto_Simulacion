import type {
  JobPayload,
  JobView,
  MonteCarloResult,
  SimConfig,
  SimResponse,
  SimulatePayload,
  ValidationResponse,
} from './types'

const BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? ''

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  })
  if (!response.ok) {
    let detail = response.statusText
    try {
      const body = (await response.json()) as { detail?: unknown }
      if (typeof body.detail === 'string') detail = body.detail
    } catch {
      /* ignore */
    }
    throw new Error(`${response.status}: ${detail}`)
  }
  return (await response.json()) as T
}

export const api = {
  health: () => request<{ status: string; version: string }>('/api/health'),
  defaultConfig: () => request<SimConfig>('/api/config/default'),
  simulate: (payload: SimulatePayload) =>
    request<SimResponse>('/api/simulate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createJob: (payload: JobPayload) =>
    request<{ job_id: string }>('/api/jobs', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getJob: (id: string) => request<JobView>(`/api/jobs/${id}`),
  validation: () => request<ValidationResponse>('/api/validation'),
  cachedMonteCarlo: () => request<MonteCarloResult>('/api/cache/montecarlo'),
}

export type { MonteCarloResult }
