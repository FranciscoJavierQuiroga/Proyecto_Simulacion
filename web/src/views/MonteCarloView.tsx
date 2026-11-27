import * as echarts from 'echarts'
import { useEffect, useMemo } from 'react'
import { EChart } from '../components/EChart'
import { JobProgress } from '../components/JobProgress'
import { fmtInt, fmtNum, fmtPct } from '../lib/format'
import { useStore } from '../store/useStore'
import type { LevelResult, MonteCarloResult } from '../api/types'

const AXIS_LABEL = { color: '#7fa4b8', fontSize: 10 }
const SPLIT_LINE = { lineStyle: { color: 'rgba(56, 189, 248, 0.08)' } }

function downloadFile(name: string, text: string, mime: string) {
  const blob = new Blob([text], { type: mime })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  anchor.click()
  URL.revokeObjectURL(url)
}

function survivalColor(value: number): string {
  if (value >= 0.8) return 'num-good'
  if (value >= 0.4) return 'num-warn'
  return 'num-bad'
}

function SurvivalChart({ levels }: { levels: LevelResult[] }) {
  const option = useMemo<echarts.EChartsOption>(() => {
    return {
      backgroundColor: 'transparent',
      grid: { left: 46, right: 24, top: 36, bottom: 38 },
      legend: {
        top: 0,
        textStyle: { color: '#7fa4b8', fontSize: 11 },
        itemWidth: 12,
        itemHeight: 8,
      },
      tooltip: {
        trigger: 'axis',
        backgroundColor: 'rgba(4, 14, 24, 0.94)',
        borderColor: 'rgba(56, 189, 248, 0.35)',
        textStyle: { color: '#dff3ff', fontSize: 11 },
        formatter: (params: unknown) => {
          const items = params as { dataIndex: number }[]
          if (!items.length) return ''
          const level = levels[items[0].dataIndex]
          if (!level) return ''
          return [
            `<b>N_a = ${level.n_attackers}</b>`,
            `Supervivencia: ${fmtPct(level.survival_rate)}`,
            `IC 95%: [${fmtPct(level.ci_low)}, ${fmtPct(level.ci_high)}]`,
            `Neutralizadas: ${fmtNum(level.mean_neutralized, 2)}`,
            `Impactos: ${fmtNum(level.mean_impacts, 2)}`,
            `Determinístico: ${level.deterministic.impacts} impactos`,
          ].join('<br/>')
        },
      },
      xAxis: {
        type: 'category',
        data: levels.map((level) => `N_a=${level.n_attackers}`),
        axisLabel: AXIS_LABEL,
        axisLine: { lineStyle: { color: 'rgba(56, 189, 248, 0.25)' } },
        axisTick: { show: false },
      },
      yAxis: {
        type: 'value',
        min: 0,
        max: 1,
        axisLabel: { ...AXIS_LABEL, formatter: (value: number) => `${Math.round(value * 100)}%` },
        splitLine: SPLIT_LINE,
      },
      series: [
        {
          name: 'Estocástico',
          type: 'bar',
          barWidth: 42,
          data: levels.map((level) => level.survival_rate),
          itemStyle: {
            borderRadius: [5, 5, 0, 0],
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: '#67e8f9' },
              { offset: 1, color: 'rgba(34, 211, 238, 0.18)' },
            ]),
          },
          label: {
            show: true,
            position: 'top',
            color: '#dff3ff',
            fontSize: 11,
            formatter: (params: any) => `${Math.round(Number(params.value) * 100)}%`,
          },
        },
        {
          name: 'IC 95%',
          type: 'custom',
          data: levels.map((level, index) => [
            index,
            level.survival_rate,
            level.ci_low,
            level.ci_high,
          ]),
          renderItem: (_params: unknown, api: any) => {
            const x = api.coord([api.value(0), api.value(1)])[0]
            const low = api.coord([api.value(0), api.value(2)])[1]
            const high = api.coord([api.value(0), api.value(3)])[1]
            const half = 10
            const style = { stroke: '#a5f3fc', lineWidth: 1.6 }
            return {
              type: 'group',
              children: [
                { type: 'line', shape: { x1: x, y1: low, x2: x, y2: high }, style },
                {
                  type: 'line',
                  shape: { x1: x - half, y1: low, x2: x + half, y2: low },
                  style,
                },
                {
                  type: 'line',
                  shape: { x1: x - half, y1: high, x2: x + half, y2: high },
                  style,
                },
              ],
            }
          },
          z: 10,
        },
        {
          name: 'Determinístico',
          type: 'scatter',
          data: levels.map((level, index) => [
            index,
            level.deterministic.impacts === 0 ? 1 : 0,
          ]),
          symbol: 'diamond',
          symbolSize: 11,
          itemStyle: { color: '#fbbf24' },
          z: 12,
        },
      ],
    }
  }, [levels])

  return <EChart option={option} height={310} />
}

function ImpactChart({ levels }: { levels: LevelResult[] }) {
  const option = useMemo<echarts.EChartsOption>(() => {
    return {
      backgroundColor: 'transparent',
      grid: { left: 46, right: 24, top: 36, bottom: 38 },
      legend: {
        top: 0,
        textStyle: { color: '#7fa4b8', fontSize: 11 },
        itemWidth: 12,
        itemHeight: 8,
      },
      tooltip: {
        trigger: 'axis',
        backgroundColor: 'rgba(4, 14, 24, 0.94)',
        borderColor: 'rgba(56, 189, 248, 0.35)',
        textStyle: { color: '#dff3ff', fontSize: 11 },
      },
      xAxis: {
        type: 'category',
        data: levels.map((level) => `N_a=${level.n_attackers}`),
        axisLabel: AXIS_LABEL,
        axisLine: { lineStyle: { color: 'rgba(56, 189, 248, 0.25)' } },
        axisTick: { show: false },
      },
      yAxis: {
        type: 'value',
        min: 0,
        axisLabel: AXIS_LABEL,
        splitLine: SPLIT_LINE,
      },
      series: [
        {
          name: 'Impactos medios (estocástico)',
          type: 'bar',
          barWidth: 34,
          data: levels.map((level) => Number(level.mean_impacts.toFixed(2))),
          itemStyle: { color: 'rgba(251, 146, 60, 0.75)', borderRadius: [5, 5, 0, 0] },
        },
        {
          name: 'Impactos determinístico',
          type: 'line',
          data: levels.map((level) => level.deterministic.impacts),
          symbol: 'diamond',
          symbolSize: 11,
          lineStyle: { color: '#fbbf24', width: 2 },
          itemStyle: { color: '#fbbf24' },
        },
      ],
    }
  }, [levels])

  return <EChart option={option} height={310} />
}

function SensitivityChart({ mc }: { mc: MonteCarloResult }) {
  const option = useMemo<echarts.EChartsOption>(() => {
    const rows = mc.sensitivity
    return {
      backgroundColor: 'transparent',
      grid: { left: 50, right: 24, top: 36, bottom: 46 },
      tooltip: {
        trigger: 'axis',
        backgroundColor: 'rgba(4, 14, 24, 0.94)',
        borderColor: 'rgba(56, 189, 248, 0.35)',
        textStyle: { color: '#dff3ff', fontSize: 11 },
        formatter: (params: unknown) => {
          const items = params as { dataIndex: number }[]
          if (!items.length) return ''
          const row = rows[items[0].dataIndex]
          if (!row) return ''
          return [
            `<b>Interceptores = ${row.value}</b>`,
            `Supervivencia: ${fmtPct(row.survival_rate)}`,
            `IC 95%: [${fmtPct(row.ci_low)}, ${fmtPct(row.ci_high)}]`,
            `Impactos medios: ${fmtNum(row.mean_impacts, 2)}`,
          ].join('<br/>')
        },
      },
      xAxis: {
        type: 'value',
        name: 'interceptores',
        nameTextStyle: { color: '#7fa4b8', fontSize: 10 },
        axisLabel: AXIS_LABEL,
        axisLine: { lineStyle: { color: 'rgba(56, 189, 248, 0.25)' } },
        splitLine: SPLIT_LINE,
      },
      yAxis: {
        type: 'value',
        min: 0,
        max: 1,
        axisLabel: { ...AXIS_LABEL, formatter: (value: number) => `${Math.round(value * 100)}%` },
        splitLine: SPLIT_LINE,
      },
      series: [
        {
          name: 'Supervivencia',
          type: 'line',
          data: rows.map((row) => [row.value, row.survival_rate]),
          smooth: true,
          symbol: 'circle',
          symbolSize: 8,
          lineStyle: { color: '#4ade80', width: 2.4 },
          itemStyle: { color: '#4ade80' },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: 'rgba(74, 222, 128, 0.25)' },
              { offset: 1, color: 'rgba(74, 222, 128, 0)' },
            ]),
          },
        },
        {
          name: 'IC 95%',
          type: 'custom',
          data: rows.map((row) => [row.value, row.survival_rate, row.ci_low, row.ci_high]),
          renderItem: (_params: unknown, api: any) => {
            const x = api.coord([api.value(0), api.value(1)])[0]
            const low = api.coord([api.value(0), api.value(2)])[1]
            const high = api.coord([api.value(0), api.value(3)])[1]
            const style = { stroke: '#a7f3d0', lineWidth: 1.4 }
            return {
              type: 'line',
              shape: { x1: x, y1: low, x2: x, y2: high },
              style,
            }
          },
          z: 5,
        },
      ],
    }
  }, [mc])

  return <EChart option={option} height={280} />
}

export function MonteCarloView() {
  const mc = useStore((state) => state.mc)
  const job = useStore((state) => state.job)
  const config = useStore((state) => state.config)
  const runMonteCarlo = useStore((state) => state.runMonteCarlo)
  const loadCachedMonteCarlo = useStore((state) => state.loadCachedMonteCarlo)
  const mcCached = useStore((state) => state.mcCached)
  const busy = job?.status === 'queued' || job?.status === 'running'

  useEffect(() => {
    if (!mc && !job) void loadCachedMonteCarlo()
  }, [mc, job, loadCachedMonteCarlo])

  const exportJson = () => {
    if (!mc) return
    downloadFile('montecarlo.json', JSON.stringify(mc, null, 2), 'application/json')
  }

  const exportCsv = () => {
    if (!mc) return
    const lines = [
      'n_attackers,runs,survivals,survival_rate,ci_low,ci_high,mean_neutralized,mean_impacts,mean_neutralization_rate,deterministic_impacts,deterministic_survival',
    ]
    for (const level of mc.levels) {
      lines.push(
        [
          level.n_attackers,
          level.runs,
          level.survivals,
          level.survival_rate.toFixed(4),
          level.ci_low.toFixed(4),
          level.ci_high.toFixed(4),
          level.mean_neutralized.toFixed(3),
          level.mean_impacts.toFixed(3),
          level.mean_neutralization_rate.toFixed(4),
          level.deterministic.impacts,
          level.deterministic.impacts === 0 ? 1 : 0,
        ].join(','),
      )
    }
    downloadFile('montecarlo.csv', lines.join('\n'), 'text/csv')
  }

  return (
    <div className="view">
      <div className="page">
        <div className="page-head">
          <div>
            <h1 className="page-title">Monte Carlo y análisis</h1>
            <p className="page-sub">
              Corridas estocásticas para N_a = 5, 10 y 20 con intervalos de confianza de Wilson,
              comparación con la corrida determinística y análisis de sensibilidad al número de
              interceptores.
            </p>
          </div>
          <div className="btn-row">
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={() => void runMonteCarlo(30)}
            >
              30 corridas / nivel
            </button>
            <button
              type="button"
              className="btn primary"
              disabled={busy}
              onClick={() => void runMonteCarlo(100)}
            >
              100 corridas / nivel
            </button>
          </div>
        </div>

        {job && <JobProgress job={job} />}

        {mcCached && !job && (
          <p className="note" style={{ marginTop: 10 }}>
            Mostrando resultados precalculados con la semilla del informe. Ejecuta 100 corridas
            para recalcular en vivo con la configuración actual.
          </p>
        )}

        {mc && (
          <div className="stack" style={{ marginTop: 18 }}>
            <div className="summary-cards">
              {mc.levels.map((level) => (
                <div className="summary-card" key={level.n_attackers}>
                  <div className="k">N_a = {level.n_attackers}</div>
                  <div className="v">
                    {fmtPct(level.survival_rate)}
                    <small>
                      [{fmtPct(level.ci_low)}, {fmtPct(level.ci_high)}]
                    </small>
                  </div>
                  <div className="note">
                    {fmtNum(level.mean_neutralized, 2)} neutralizadas ·{' '}
                    {fmtNum(level.mean_impacts, 2)} impactos
                  </div>
                </div>
              ))}
              <div className="summary-card">
                <div className="k">Corridas por nivel</div>
                <div className="v">
                  {fmtInt(mc.runs)}
                  <small>IC {Math.round(mc.confidence * 100)}%</small>
                </div>
                <div className="note">{mc.levels.length} niveles de saturación</div>
              </div>
            </div>

            <div className="grid-charts">
              <section className="card">
                <div className="card-head">
                  <span className="card-title">Supervivencia vs saturación</span>
                  <span className="panel-sub">barra + IC 95%</span>
                </div>
                <div className="card-body">
                  <SurvivalChart levels={mc.levels} />
                </div>
              </section>
              <section className="card">
                <div className="card-head">
                  <span className="card-title">Impactos: estocástico vs determinístico</span>
                  <span className="panel-sub">comparación D5</span>
                </div>
                <div className="card-body">
                  <ImpactChart levels={mc.levels} />
                </div>
              </section>
            </div>

            <section className="card">
              <div className="card-head">
                <span className="card-title">Tabla de resultados</span>
                <div className="btn-row">
                  <button type="button" className="btn ghost small" onClick={exportCsv}>
                    Exportar CSV
                  </button>
                  <button type="button" className="btn ghost small" onClick={exportJson}>
                    Exportar JSON
                  </button>
                </div>
              </div>
              <div className="card-body">
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>N_a</th>
                        <th>Corridas</th>
                        <th>Supervivencia</th>
                        <th>IC 95%</th>
                        <th>Neutralizadas</th>
                        <th>Impactos</th>
                        <th>Det. impactos</th>
                        <th>Det. supervivencia</th>
                      </tr>
                    </thead>
                    <tbody>
                      {mc.levels.map((level) => (
                        <tr key={level.n_attackers}>
                          <td>{level.n_attackers}</td>
                          <td>{level.runs}</td>
                          <td className={survivalColor(level.survival_rate)}>
                            {fmtPct(level.survival_rate)}
                          </td>
                          <td>
                            [{fmtPct(level.ci_low)}, {fmtPct(level.ci_high)}]
                          </td>
                          <td>{fmtNum(level.mean_neutralized, 2)}</td>
                          <td>{fmtNum(level.mean_impacts, 2)}</td>
                          <td>{level.deterministic.impacts}</td>
                          <td className={level.deterministic.impacts === 0 ? 'num-good' : 'num-bad'}>
                            {level.deterministic.impacts === 0 ? 'Sí' : 'No'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="note" style={{ marginTop: 10 }}>
                  {fmtInt(mc.runs)} corridas por nivel con semilla base{' '}
                  <span className="mono">{config?.seed ?? '—'}</span>. El determinístico usa la
                  misma semilla sin ruido ambiental.
                </p>
              </div>
            </section>

            {mc.sensitivity.length > 0 && (
              <div className="grid-charts">
                <section className="card">
                  <div className="card-head">
                    <span className="card-title">Sensibilidad al número de interceptores</span>
                    <span className="panel-sub">N_a = 20</span>
                  </div>
                  <div className="card-body">
                    <SensitivityChart mc={mc} />
                  </div>
                </section>
                <section className="card">
                  <div className="card-head">
                    <span className="card-title">Detalle de sensibilidad</span>
                    <span className="panel-sub">IC 95%</span>
                  </div>
                  <div className="card-body">
                    <div className="table-wrap">
                      <table className="data-table compact">
                        <thead>
                          <tr>
                            <th>Interceptores</th>
                            <th>Supervivencia</th>
                            <th>IC 95%</th>
                            <th>Impactos medios</th>
                          </tr>
                        </thead>
                        <tbody>
                          {mc.sensitivity.map((row) => (
                            <tr key={row.value}>
                              <td>{row.value}</td>
                              <td className={survivalColor(row.survival_rate)}>
                                {fmtPct(row.survival_rate)}
                              </td>
                              <td>
                                [{fmtPct(row.ci_low)}, {fmtPct(row.ci_high)}]
                              </td>
                              <td>{fmtNum(row.mean_impacts, 2)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </section>
              </div>
            )}

            <p className="note">
              Lectura: la caída de supervivencia entre 30 y 100 corridas se explica por la cola de
              la distribución de llegadas y el agotamiento de interceptores. La sensibilidad
              identifica el número de interceptores a partir del cual la defensa satura.
            </p>
          </div>
        )}

        {!mc && !job && (
          <section className="card" style={{ marginTop: 18 }}>
            <div className="card-body">
              <div className="empty">
                Sin resultados todavía. Ejecuta <strong>30</strong> corridas para una demo rápida o{' '}
                <strong>100</strong> para el informe (puede tardar 2–3 min). Puedes seguir usando
                la app mientras se calcula.
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
