# Guion de sustentación — Cúpula de Hierro Naval

Duración objetivo: **15 minutos** (demostración sobre la aplicación web desplegada o `docker compose
up`, no sobre el IDE).

## Reparto del tiempo

| Min | Bloque | Contenido |
|---|---|---|
| 0:00–1:30 | Apertura | Problema: saturación de una defensa naval; objetivo y entregable. |
| 1:30–4:30 | Modelo | Variables, cinemática (gravedad + arrastre), radar, control de fuego, interceptor. |
| 4:30–6:00 | Estados | Diagrama de estados y re-enganche tras fallo. |
| 6:00–8:30 | Demo 1 | Aplicación web, modo determinístico, `N_a = 5`: estados y radar 2D. |
| 8:30–11:00 | Demo 2 | Cambiar en vivo `N_a = 20`, semilla, inventario y modo; mostrar saturación. |
| 11:00–13:00 | Resultados | Monte Carlo: supervivencia vs `N_a` con IC; sensibilidad al inventario. |
| 13:00–14:30 | Validación | Error vs Δt (orden 4) y justificación del paso. |
| 14:30–15:00 | Cierre | Conclusiones y limitaciones. |

## Checklist de la demo (aplicación web)

1. Abrir el **enlace desplegado** (o `docker compose up --build` en local), no el IDE. Verificar
   `GET /api/health`.
2. En **Escenario**, verificar el buque, las amenazas con color por estado, los interceptores, el
   radar 2D y el registro de eventos.
3. Modo **determinístico**, `N_a = 5`: mostrar que las letales terminan en verde (neutralizadas) y
   no hay impactos.
4. Cambiar a **estocástico**, `N_a = 20` e inventario 16: observar el agotamiento de interceptores y
   los impactos (rojo). Explicar la diferencia de supervivencia.
5. Editar `N_a`, semilla, `TTI max`, `R_kill` y `N interceptores`; pulsar **Aplicar y simular** sin
   recompilar. Probar **Guardar/Cargar JSON**.
6. Ir a **Monte Carlo**: ejecutar **30 corridas / nivel** para la demo (100 para el informe), mostrar
   progreso, tabla con IC, gráficas, sensibilidad y exportación CSV/JSON.
7. Ir a **Validación**: tabla de convergencia, gráfica log–log y Δt recomendado.
8. Mostrar cámara (Cine/Cenital/Persec.), velocidad y calidad gráfica; cerrar con la pestaña Ayuda.
9. Enseñar el `LEEME` con requisitos, pasos y la URL pública activa.

## Mapa código ↔ modelo (para ubicar respuestas)

| Concepto | Archivo |
|---|---|
| Integrador RK4 y solución analítica | `sim/integrator.py` |
| Gravedad/arrastre/viento/oleaje | `sim/environment.py` |
| Lanzamiento balístico/rasante y saturación | `sim/threat.py` |
| Detección, horizonte, barrido, capacidad | `sim/radar.py` |
| TTI y ventana de enganche | `sim/fire_control.py` |
| Guiado y espoleta | `sim/interceptor.py` |
| Máquina de estados y transiciones | `sim/state_machine.py` |
| Orquestación, re-enganche, resultados | `sim/simulation.py` |
| Monte Carlo, Wilson, sensibilidad | `sim/montecarlo.py` |
| Validación numérica | `sim/validation.py` |
| Escena 3D, HUD y radar 2D | `web/src/scene/`, `web/src/components/` |
| Vistas, panel de parámetros y gráficas | `web/src/views/`, `web/src/components/ControlPanel.tsx` |
| API, jobs y caché | `server/main.py`, `server/jobs.py` |
| Parámetros y persistencia | `sim/config.py`, `configs/default.json` |

## Preguntas probables y respuestas

**¿Por qué RK4 y no Euler?** RK4 es de cuarto orden: el error baja como Δt⁴. El estudio de
convergencia muestra orden ≈ 4 y error ≈ 10⁻⁹ m con Δt = 0,05 s; Euler exigiría pasos mucho
menores.

**¿Cómo justifica Δt = 0,05 s?** Por dos criterios: (1) el error de validación con arrastre a ese
paso es 1,99·10⁻⁹ m; (2) la espoleta usa distancia segmento–punto, evitando el *tunneling* pese a
que el interceptor avanza 45 m por paso.

**¿Qué significa la tasa de supervivencia?** Es la fracción de corridas sin ningún impacto en el
buque; se reporta con IC de Wilson al 95 %.

**¿Por qué cae la supervivencia con `N_a = 20`?** Saturación: hay más amenazas letales que
interceptores disponibles (`N_int = 16`); los fallos de kill y las detecciones tardías consumen
interceptores extra y el inventario se agota.

**¿Por qué la sensibilidad a `TTI_max` es plana y a `N_int` no?** Bajo saturación el recurso
limitante es el número de interceptores; ampliar la ventana de enganche no crea interceptores.

**¿Cómo se evita el doble conteo o el re-enganche infinito?** Cada re-enganche consume un
interceptor del inventario; cuando se agota, no hay más enganches y la amenaza termina en impacto
o pasa.

**¿Cómo se garantiza reproducibilidad?** Semilla fija (`numpy.default_rng`) y semilla derivada por
corrida en Monte Carlo; el modo determinístico anula ruido, clutter y fallos.

**¿Dónde se cambia un parámetro sin recompilar?** En el panel de la aplicación, en
`configs/default.json` o cargando un JSON; **Aplicar y simular** recalcula el escenario. La API es
*stateless* y valida cada petición en el servidor.

**¿Qué es el clutter y cómo entra?** Detecciones falsas por oleaje, modeladas como
`Poisson(λ_c(1+S))` que ocupan capacidad de pistas y reducen la detección útil.

**¿Qué supuestos son más fuertes?** Guiado por persecución pura, radar fenomenológico sin SNR y
ausencia de recarga de lanzadores; se declaran como limitaciones.


**¿Por qué una aplicación web y no un `.exe`?** La rúbrica permite entrega web con un enlace
desplegado; evita instalar dependencias, permite cambiar parámetros sin recompilar y mantiene el mismo
motor Python. El enlace debe estar activo hasta la sustentación.

**¿Cómo se garantiza que la interfaz y el documento coincidan?** Ambos usan el mismo `sim/`; la API
solo orquesta y serializa. Los resultados del panel se pueden reproducir con
`python main.py --mc --runs 100`.
