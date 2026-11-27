export function HelpView() {
  return (
    <div className="view">
      <div className="page">
        <div className="page-head">
          <div>
            <h1 className="page-title">Guía rápida</h1>
            <p className="page-sub">
              Simulador web de la Cúpula de Hierro Naval. El motor físico y el Monte Carlo corren
              en Python; la escena, el HUD y las gráficas en el navegador.
            </p>
          </div>
        </div>

        <div className="help-grid">
          <section className="card help-card">
            <div className="card-body">
              <h3>Cómo usar</h3>
              <ul>
                <li>
                  <strong>Escenario</strong>: reproduce la simulación, cambia parámetros y observa
                  el estado de cada amenaza y los interceptores.
                </li>
                <li>
                  <strong>Monte Carlo</strong>: ejecuta 30 o 100 corridas por nivel y exporta los
                  resultados.
                </li>
                <li>
                  <strong>Validación</strong>: revisa la convergencia del integrador RK4.
                </li>
              </ul>
              <p style={{ marginTop: 10 }}>
                Atajos: <span className="kbd">Espacio</span> pausa/reanuda,{' '}
                <span className="kbd">R</span> reinicia. La cámara se orbita con el mouse; usa los
                presets <em>Cine</em>, <em>Cenital</em> y <em>Persec.</em>
              </p>
            </div>
          </section>

          <section className="card help-card">
            <div className="card-body">
              <h3>Modelo y estados</h3>
              <p>
                Cinemática con gravedad y arrastre cuadrático, integrada con RK4. Amenazas
                balísticas y rasantes, saturación por <span className="code">N_a</span> y{' '}
                <span className="code">Δt_a</span>, radar con horizonte y clutter, control de fuego
                con latencia y ventana de TTI, interceptor con guiado y espoleta por distancia
                segmento–punto.
              </p>
              <p>
                Máquina de estados: No detectada → Rastreada → Evaluada (inocua/letal) → Enganchada
                → Neutralizada / Impacto, con re-enganche tras un fallo. El modo determinístico usa
                la misma semilla sin ruido.
              </p>
            </div>
          </section>

          <section className="card help-card">
            <div className="card-body">
              <h3>Monte Carlo</h3>
              <p>
                100 corridas por nivel para N_a = 5, 10 y 20, tasa de supervivencia con intervalos
                de confianza de Wilson, comparación con la corrida determinística y sensibilidad al
                número de interceptores.
              </p>
              <p>
                Puedes seguir navegando mientras el cálculo corre en segundo plano. Los botones de
                exportación generan CSV y JSON.
              </p>
            </div>
          </section>

          <section className="card help-card">
            <div className="card-body">
              <h3>Validación</h3>
              <p>
                Se compara RK4 con la solución analítica del tiro parabólico en vacío y con una
                referencia de paso fino cuando hay arrastre. El error de arrastre cae con orden
                ≈4; el Δt máximo recomendado se reporta en la vista de Validación.
              </p>
            </div>
          </section>

          <section className="card help-card">
            <div className="card-body">
              <h3>Stack y API</h3>
              <p>
                Backend FastAPI + NumPy; frontend React + TypeScript + Three.js + ECharts. La
                configuración es stateless: viaja en cada petición y se puede exportar/importar.
              </p>
              <ul>
                <li>
                  <span className="code">POST /api/simulate</span> — frames, eventos y resultado.
                </li>
                <li>
                  <span className="code">POST /api/jobs</span> — Monte Carlo o sensibilidad
                  asíncrona.
                </li>
                <li>
                  <span className="code">GET /api/jobs/&#123;id&#125;</span> — progreso y resultado.
                </li>
                <li>
                  <span className="code">GET /api/validation</span> — tabla de convergencia.
                </li>
              </ul>
            </div>
          </section>

          <section className="card help-card">
            <div className="card-body">
              <h3>Cobertura de la rúbrica</h3>
              <ul>
                <li>A1: ejecutable web y LEEME con pasos reproducibles.</li>
                <li>A2: radar, control de fuego, guiado y espoleta visibles en escena y HUD.</li>
                <li>A3: balística/rasante con gravedad, arrastre y saturación.</li>
                <li>A4: máquina de estados y re-enganche en el registro de eventos.</li>
                <li>A5: viento, oleaje, semilla y modo determinístico/estocástico.</li>
                <li>A6: Monte Carlo con IC y sensibilidad.</li>
                <li>A7: escena en tiempo real y parámetros sin recompilar.</li>
                <li>D1–D6: matriz de variables, modelo, estados, validación, análisis y referencias.</li>
              </ul>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
