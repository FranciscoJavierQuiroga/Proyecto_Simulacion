import * as echarts from 'echarts'
import { useEffect, useMemo } from 'react'
import { EChart } from '../components/EChart'
import { fmtNum } from '../lib/format'
import { useStore } from '../store/useStore'

const AXIS_LABEL = { color: '#7fa4b8', fontSize: 10 }

export function ValidationView() {
  const validation = useStore((state) => state.validation)
  const loading = useStore((state) => state.validationLoading)
  const loadValidation = useStore((state) => state.loadValidation)
  const config = useStore((state) => state.config)

  useEffect(() => {
    if (!validation) void loadValidation()
  }, [validation, loadValidation])

  const option = useMemo<echarts.EChartsOption>(() => {
    const rows = validation?.rows ?? []
    const withDrag = rows.filter((row) => row.drag_error_m > 0)
    const reference =
      withDrag.length > 0
        ? rows.map((row) => [
            row.dt,
            withDrag[0].drag_error_m * Math.pow(row.dt / withDrag[0].dt, 4),
          ])
        : []
    return {
      backgroundColor: 'transparent',
      grid: { left: 64, right: 26, top: 40, bottom: 52 },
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
        type: 'log',
        name: 'Δt (s)',
        nameLocation: 'middle',
        nameGap: 30,
        nameTextStyle: { color: '#7fa4b8', fontSize: 10 },
        axisLabel: { ...AXIS_LABEL, formatter: (value: number) => `${value}` },
        splitLine: { lineStyle: { color: 'rgba(56, 189, 248, 0.07)' } },
      },
      yAxis: {
        type: 'log',
        name: 'error (m)',
        nameTextStyle: { color: '#7fa4b8', fontSize: 10 },
        axisLabel: { ...AXIS_LABEL, formatter: (value: number) => value.toExponential(0) },
        splitLine: { lineStyle: { color: 'rgba(56, 189, 248, 0.07)' } },
      },
      series: [
        {
          name: 'Vacío',
          type: 'line',
          data: rows.map((row) => [row.dt, Math.max(row.vacuum_error_m, 1e-16)]),
          symbol: 'circle',
          symbolSize: 7,
          lineStyle: { color: '#22d3ee', width: 2 },
          itemStyle: { color: '#22d3ee' },
        },
        {
          name: 'Con arrastre',
          type: 'line',
          data: rows.map((row) => [row.dt, Math.max(row.drag_error_m, 1e-16)]),
          symbol: 'circle',
          symbolSize: 7,
          lineStyle: { color: '#fb923c', width: 2 },
          itemStyle: { color: '#fb923c' },
        },
        {
          name: 'Referencia O(Δt⁴)',
          type: 'line',
          data: reference,
          symbol: 'none',
          lineStyle: { color: '#e879f9', width: 1.5, type: 'dashed' },
        },
      ],
    }
  }, [validation])

  return (
    <div className="view">
      <div className="page">
        <div className="page-head">
          <div>
            <h1 className="page-title">Validación determinística</h1>
            <p className="page-sub">
              Comparación del integrador RK4 con la solución analítica del tiro parabólico en vacío
              y con una referencia de paso fino cuando hay arrastre. Se reporta el error y se
              justifica el paso Δt (D4).
            </p>
          </div>
          <button
            type="button"
            className="btn"
            onClick={() => void loadValidation()}
            disabled={loading}
          >
            {loading ? 'Calculando…' : 'Recalcular'}
          </button>
        </div>

        <div className="summary-cards">
          <div className="summary-card">
            <div className="k">Δt recomendado</div>
            <div className="v">
              {validation?.recommended_dt ?? '—'}
              <small>s</small>
            </div>
            <div className="note">error de arrastre ≤ {validation?.tolerance_m ?? 1} m</div>
          </div>
          <div className="summary-card">
            <div className="k">Ventana de validación</div>
            <div className="v">
              {validation?.t_end ?? 12}
              <small>s</small>
            </div>
            <div className="note">tiro a 200 m/s y 45°</div>
          </div>
          <div className="summary-card">
            <div className="k">Orden observado</div>
            <div className="v">
              {validation?.rows.at(-1)?.observed_order?.toFixed(2) ?? '—'}
              <small>≈ 4</small>
            </div>
            <div className="note">coherente con RK4</div>
          </div>
          <div className="summary-card">
            <div className="k">Paso usado en la app</div>
            <div className="v">
              {config?.dt ?? 0.05}
              <small>s</small>
            </div>
            <div className="note">muy por debajo del umbral</div>
          </div>
        </div>

        <div className="validation-grid">
          <section className="card">
            <div className="card-head">
              <span className="card-title">Error vs Δt</span>
              <span className="panel-sub">escala log-log</span>
            </div>
            <div className="card-body">
              <EChart option={option} height={380} />
            </div>
          </section>

          <section className="card">
            <div className="card-head">
              <span className="card-title">Tabla de convergencia</span>
              <span className="panel-sub">D4</span>
            </div>
            <div className="card-body">
              <div className="table-wrap">
                <table className="data-table compact">
                  <thead>
                    <tr>
                      <th>Δt (s)</th>
                      <th>Vacío (m)</th>
                      <th>Arrastre (m)</th>
                      <th>Orden</th>
                      <th>≤ 1 m</th>
                    </tr>
                  </thead>
                  <tbody>
                    {validation?.rows.map((row) => (
                      <tr key={row.dt}>
                        <td>{row.dt}</td>
                        <td>{row.vacuum_error_m.toExponential(3)}</td>
                        <td>{row.drag_error_m.toExponential(3)}</td>
                        <td>{row.observed_order === null ? '—' : row.observed_order.toFixed(2)}</td>
                        <td
                          className={
                            row.drag_error_m <= (validation?.tolerance_m ?? 1)
                              ? 'num-good'
                              : 'num-bad'
                          }
                        >
                          {row.drag_error_m <= (validation?.tolerance_m ?? 1) ? 'Sí' : 'No'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="note" style={{ marginTop: 12 }}>
                Error de vacío ~1e-12 m y error de arrastre que cae cuatro órdenes por cada
                reducción de Δt, lo que confirma el orden 4 de RK4. Con Δt ={' '}
                {fmtNum(validation?.recommended_dt ?? 0.4, 3)} s el error de arrastre es inferior a
                1 m para la ventana validada.
              </p>
            </div>
          </section>
        </div>

        <p className="note" style={{ marginTop: 16 }}>
          La app simula con Δt = 0.05 s, más fino que el máximo recomendado, para que el error de
          integración sea despreciable frente a las no linealidades del escenario (arrastre,
          guiado y espoleta).
        </p>
      </div>
    </div>
  )
}
