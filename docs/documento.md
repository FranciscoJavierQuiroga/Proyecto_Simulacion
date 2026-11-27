# Simulación de la Cúpula de Hierro Naval: defensa, ataque y ambiente

- **Asignatura:** Simulación de Computadores
- **Programa:** Ingeniería de Sistemas y Computación
- **Docente:** Juan Camilo González Silva
- **Integrantes:** Francisco Quiroga y Karolain Giraldo
- **Fecha:** 27 de noviembre de 2026

---

## Resumen

Se desarrolló un simulador de una cúpula de hierro naval que integra tres subsistemas:
**defensa** (radar, control de fuego e interceptores), **ataque** (trayectorias balísticas y
rasantes con gravedad, arrastre y saturación) y **ambiente** (viento, oleaje y clutter). El
movimiento se integra con Runge–Kutta de cuarto orden (RK4) y se valida contra la solución
analítica del tiro parabólico en vacío y contra una solución de referencia de alta resolución
con arrastre (orden de convergencia observado ≈ 4). La máquina de estados de amenazas
(modelo `No detectada → Rastreada → Evaluada → Enganchada → Neutralizada/Impacto`, con
re-enganche ante fallo) se implementó de forma explícita y verificable. El estudio Monte Carlo
(100 corridas por nivel, IC de Wilson al 95 %) muestra que el sistema sostiene 100 % de
supervivencia con `N_a = 5, 10` y cae a 21,0 % [14,2 %, 30,0 %] con `N_a = 20` por saturación;
un análisis de sensibilidad confirma que el cuello de botella es el inventario de interceptores,
no la ventana de TTI. El aplicativo se reimplementó como **aplicación web** (FastAPI + React +
TypeScript + Three.js) con escena 3D, HUD, panel de parámetros editable sin recompilar y
resultados descargables; las instrucciones de ejecución están en el `LEEME`.

---

## 1. Introducción y objetivos

Una cúpula de hierro naval debe detectar amenazas aéreas, decidir cuáles son letales, asignar
interceptores y neutralizarlas antes del impacto, todo bajo incertidumbre ambiental. El objetivo
del taller es simular ese ciclo completo y analizar, de forma cuantitativa, cómo la **saturación**
(número de atacantes) y el **inventario de defensa** afectan la supervivencia del buque.

**Objetivos específicos**

1. Formular el modelo matemático de los tres subsistemas y justificar sus supuestos.
2. Integrar la cinemática paso a paso y validar el integrador numéricamente.
3. Implementar la máquina de estados de las amenazas con re-enganche.
4. Cuantificar la supervivencia con Monte Carlo e intervalos de confianza.
5. Entregar una aplicación web desplegable que reproduzca todo el modelo sin instalar el entorno de
desarrollo.

---

## 2. Descripción del sistema

- **Buque:** plataforma en el origen del sistema de coordenadas; alberga radar y lanzadores.
- **Radar:** cobertura limitada por alcance y horizonte, barrido periódico, capacidad finita de
  pistas y detecciones falsas por clutter.
- **Control de fuego:** evalúa la letalidad de cada pista, calcula el tiempo al impacto (TTI) y
  decide el enganche respetando una ventana de TTI y una latencia de decisión.
- **Interceptor:** se guía por persecución pura con aceleración lateral acotada; su espoleta
  detona a una distancia de letalidad con probabilidad de kill.
- **Amenazas:** perfiles balístico y rasante, lanzados en saturación (`N_a`, `Δt_a`).
- **Ambiente:** gravedad y densidad del aire deterministas; viento, oleaje y clutter estocásticos
  con semilla reproducible.

Sistema de coordenadas ENU (Este, Norte, Arriba) con el buque en el origen; unidades SI.

### 2.1 Arquitectura del aplicativo

El motor de simulación (`sim/`) permanece en Python y se expone mediante una API FastAPI. El
frontend (React + TypeScript + Vite) renderiza la escena 3D con Three.js, el HUD y las gráficas con
Apache ECharts. La configuración es *stateless*: viaja en cada petición y puede exportarse/importarse
como JSON, de modo que los parámetros se cambian sin recompilar. El Monte Carlo corre como trabajo
asíncrono con progreso y resultados descargables. En producción, FastAPI sirve el build del frontend
en un solo origen; el detalle se presenta en la Sección 8.

---


## 3. Matriz de identificación de variables (D1)

**Naturaleza:** D = determinista, E = estocástica. En modo determinístico todas las variables E
toman su valor medio y las probabilidades (`P_d`, `P_kill`) valen 1.

### 3.1 Ambiente

| Símbolo | Variable | Unidad | Rango | Nat. | Regla de actualización |
|---|---|---|---|---|---|
| g | Gravedad | m/s² | 9,80665 | D | Constante (gravedad estándar) |
| ρ | Densidad del aire | kg/m³ | 1,225 | D | Constante (ISA a nivel del mar) |
| R_e | Radio de la Tierra | m | 6,371·10⁶ | D | Constante (radio medio) |
| h_r | Altura del radar | m | 25 | D | Constante de diseño |
| v_w | Velocidad del viento | m/s | 0–20 | E | `v_w ~ N(9, 4)`, truncada a ≥ 0; en D: 0 |
| θ_w | Dirección del viento | ° | 0–360 | E | `θ_w ~ U(0, 360)`; en D: 0 |
| S | Estado del mar (Douglas) | — | 0–9 | E | `S ~ N(3, 1,2)` truncada a [0, 9]; en D: 0 |
| H_w | Altura de ola | m | 0–8,1 | E | `H_w = 0,1·S²`; en D: 0 |

### 3.2 Radar

| Símbolo | Variable | Unidad | Rango | Nat. | Regla de actualización |
|---|---|---|---|---|---|
| R_max | Alcance máximo | m | 40 000 | D | Constante |
| R_h | Alcance de horizonte | m | 0–R_max | D | `R_h(z) = √(2R_e h_r) + √(2R_e z)` |
| T_s | Periodo de barrido | s | 1,0 | D | Detección solo en `t = m·T_s` |
| C | Capacidad de pistas | pistas | 20 | D | Pistas rastreadas + falsas ≤ C |
| P_d | Probabilidad de detección | — | 0–1 | E | Bernoulli(`P_d`); en D: 1 |
| λ_c | Tasa de clutter | 1/s | 0,05 | E | Falsas alarmas `~ Poisson(λ_c(1+S))` |

### 3.3 Control de fuego

| Símbolo | Variable | Unidad | Rango | Nat. | Regla de actualización |
|---|---|---|---|---|---|
| L | Latencia de decisión | s | 2,0 | D | Lanzamiento en `t_asignación + L` |
| TTI_min | Umbral inferior de TTI | s | 3,0 | D | No engancha si `TTI < TTI_min` |
| TTI_max | Umbral superior de TTI | s | 45,0 | D | No engancha si `TTI > TTI_max` |
| m_s | Tamaño de salva | interceptores | 1 | D | Interceptores asignados por amenaza |
| T_eval | Tiempo de evaluación | s | 1,5 | D | `t_eval = t_detección + T_eval` |
| TTI | Tiempo al impacto | s | 0–∞ | D (derivada) | `TTI = (‖r‖ − R_buque)/v_radial` |

### 3.4 Interceptor

| Símbolo | Variable | Unidad | Rango | Nat. | Regla de actualización |
|---|---|---|---|---|---|
| N_int | Inventario de interceptores | unidades | 16 | D | −1 por interceptor lanzado |
| v_int | Velocidad del interceptor | m/s | 900 | D | Cota de velocidad de guiado |
| a_max | Aceleración lateral máxima | m/s² | 500 | D | `‖Δv‖ ≤ a_max·Δt` por paso |
| R_kill | Radio de letalidad (espoleta) | m | 150 | D | Detona si `d_segmento ≤ R_kill` |
| P_kill | Probabilidad de kill | — | 0,85 | E | Bernoulli(`P_kill`); en D: 1 |
| T_vuelo | Tiempo máximo de vuelo | s | 35 | D | Falla del interceptor al excederse |

### 3.5 Amenazas y ataque

| Símbolo | Variable | Unidad | Rango | Nat. | Regla de actualización |
|---|---|---|---|---|---|
| N_a | Número de atacantes | unidades | 5/10/20 | D | Lanzados en saturación |
| Δt_a | Intervalo de llegada | s | 6,0 | D | `t_k = k·Δt_a` (+ jitter en E) |
| f_bal | Fracción balística | — | 0,5 | E | Tipo por Bernoulli(`f_bal`); en D: reparto fijo |
| v_0,b | Velocidad inicial balística | m/s | 620 | D | Módulo de lanzamiento |
| v_0,s | Velocidad rasante | m/s | 300 | D | Módulo horizontal |
| h_s | Altitud rasante | m | 15 | D | Altitud impuesta constante |
| R_L | Alcance de lanzamiento | m | 22 000 | D | Distancia inicial al buque |
| ΔR_L | Jitter de alcance | m | 1 200 | E | `R ~ N(R_L, ΔR_L/2,5)` truncada |
| θ_az | Azimut de lanzamiento | ° | 90 | D | Dirección de aproximación |
| Δθ_az | Dispersión azimutal | ° | 22 | E | `θ ~ N(θ_az, Δθ_az/2,5)` |
| m | Masa de la amenaza | kg | 1 000 | D | Constante |
| C_d | Coeficiente de arrastre | — | 0,15 | D | Constante |
| A | Área frontal | m² | 0,25 | D | Constante |
| R_letal | Radio de daño | m | 450 | D | Letal si `CPA ≤ R_letal` |
| R_buque | Radio físico del buque | m | 90 | D | Usado en el cálculo de TTI |
| σ_off | Desviación del punto de mira | m | 300 | E | `offset ~ N(0, σ_off)`; en D: patrón fijo |
| θ_dis | Ángulo de disparo balístico | ° | 1–60 | D (derivada) | Resuelto por bisección para alcanzar el blanco |
| CPA | Distancia de máxima aproximación | m | 0–∞ | D (derivada) | Predicción por integración / CPA horizontal |

### 3.6 Simulación y salidas

| Símbolo | Variable | Unidad | Rango | Nat. | Regla de actualización |
|---|---|---|---|---|---|
| Δt | Paso de integración | s | 0,05 (0,1 MC) | D | Constante, justificada en §6 |
| t_end | Horizonte temporal | s | 300 | D | Cota; termina antes si todo se resuelve |
| semilla | Semilla del RNG | — | entero | D | `numpy.random.default_rng(semilla)` |
| modo | Modo de simulación | — | det./estoc. | D | Selecciona medias vs. muestreo |
| Δt_frame | Periodo de muestreo de frames | s | 0,1 | D | Guarda estado para la UI |
| N_corr | Corridas Monte Carlo | corridas | ≥ 100 | D | Repeticiones independientes |
| γ | Nivel de confianza | — | 0,95 | D | IC de Wilson |
| p_s | Tasa de supervivencia | — | 0–1 | E (salida) | `p_s = corridas sin impacto / N_corr` |
| IC | Intervalo de confianza | — | 0–1 | D (salida) | Wilson (`γ`) |

> La matriz contiene más de 45 variables, todas con símbolo, unidad, rango, naturaleza y regla de
> actualización; cada una corresponde a un parámetro o variable efectivamente implementada en
> `sim/`.

---

## 4. Modelo matemático y supuestos (D2)

### 4.1 Cinemática de las amenazas

Sea `r = (x, y, z)` la posición y `v = (v_x, v_y, v_z)` la velocidad. La aceleración es

```
a(r, v) = (0, 0, −g)  −  (½ ρ C_d A / m) · ‖v − v_w‖ · (v − v_w)
```

donde `v_w` es la velocidad del viento. El término de arrastre es cuadrático y opuesto a la
velocidad relativa aire–amenaza.

**Balística.** Se lanza desde `R_L` con rapidez `v_0,b` y ángulo de elevación `θ_dis`. El ángulo
se obtiene por bisección (40 iteraciones) resolviendo el alcance numérico con la misma física,
de modo que la trayectoria pase por el punto de mira. La velocidad inicial es

```
v_0 = v_0,b · ( cos θ_dis · û_h + sin θ_dis · ẑ )
```

**Rasante.** Vuela a altitud constante `h_s`; se anula `v_z` y se fija `z = h_s` en cada paso, con
arrastre horizontal.

**Saturación.** La amenaza `k` (k = 0…N_a−1) se lanza en `t_k = k·Δt_a` (con jitter en modo
estocástico). El punto de mira se desplaza lateralmente `offset` según la perpendicular al
azimut: `aim = offset · (−sin θ_az, cos θ_az, 0)`.

**Integración.** Se usa RK4 con paso `Δt`:

```
k1 = f(r, v)                     l1 = v
k2 = f(r + ½Δt l1, v + ½Δt k1)   l2 = v + ½Δt k1
k3 = f(r + ½Δt l2, v + ½Δt k2)   l3 = v + ½Δt k2
k4 = f(r + Δt l3,  v + Δt k3)    l4 = v + Δt k3
r⁺ = r + (Δt/6)(l1 + 2l2 + 2l3 + l4)
v⁺ = v + (Δt/6)(k1 + 2k2 + 2k3 + k4)
```

### 4.2 Radar

Cobertura: una amenaza es visible si

```
‖r‖ ≤ R_max   y   ‖r‖ ≤ R_h(z) = √(2 R_e h_r) + √(2 R_e z)
```

La detección se evalúa **solo** en los instantes de barrido `t = m·T_s`, con probabilidad `P_d`
(determinística = 1). El número de pistas simultáneas está acotado por `C`; las falsas alarmas
por clutter ocupan capacidad y se modelan como `Poisson(λ_c(1+S))`, con caducidad de 2–5 s.

### 4.3 Control de fuego y TTI

Con `r` y `v` actuales, la velocidad radial de cierre es `v_radial = −(r·v)/‖r‖` y

```
TTI = (‖r‖ − R_buque) / v_radial ,   v_radial > 0
```

Se engancha si `TTI_min ≤ TTI ≤ TTI_max`, hay interceptor libre y la pista ya fue evaluada. El
lanzamiento ocurre en `t_asignación + L` (latencia) y consume `m_s` interceptores.

### 4.4 Interceptor y espoleta

Guiado por persecución pura: la velocidad deseada apunta al blanco,

```
v_des = v_int · (p_blanco − p_int)/‖p_blanco − p_int‖
Δv = v_des − v_int ;   ‖Δv‖ ≤ a_max·Δt ;   ‖v_int‖ ≤ v_int
p_int⁺ = p_int + v_int·Δt
```

**Espoleta (anti-tunneling):** se calcula la distancia mínima entre el segmento recorrido en el
paso `[p_int, p_int⁺]` y la posición del blanco; si `d ≤ R_kill`, se resuelve el kill con
probabilidad `P_kill`. Si falla, la amenaza vuelve a `Evaluada (letal)` y se re-engacha.

### 4.5 Condiciones de terminación

- **Balística:** termina cuando `z ≤ 0` y `v_z < 0`; impacto si la distancia horizontal al buque
  es `≤ R_letal`.
- **Rasante:** impacto al entrar en `R_letal`; pasa (inocua) cuando se aleja.
- **Interceptores:** se desactivan por kill, por blanco ya resuelto o al superar `T_vuelo`.
- **Simulación:** corre hasta `t_end` o hasta que todas las amenazas lanzadas estén en estado
  terminal.

### 4.6 Valores numéricos y supuestos

| Constante | Valor | Fuente / justificación |
|---|---|---|
| g | 9,80665 m/s² | Gravedad estándar (ISO 80000-4) |
| ρ | 1,225 kg/m³ | Atmósfera estándar internacional a nivel del mar |
| R_e | 6 371 000 m | Radio medio terrestre |
| C_d | 0,15 | Orden típico de cuerpos esbeltos (Anderson, 2017) |
| m, A | 1 000 kg, 0,25 m² | Valores representativos de un misil táctico (supuesto) |
| R_kill, P_kill | 150 m, 0,85 | Radio de espoleta de defensa de punto (supuesto declarado) |
| R_max, T_s | 40 km, 1 s | Radar naval de defensa de punto (supuesto) |

Los valores marcados como supuesto son parámetros de diseño representativos; no corresponden a
especificaciones clasificadas. El modelo es deliberadamente fenomenológico: prioriza la coherencia
y la reproducibilidad sobre la fidelidad de un sistema real.

---

## 5. Máquina de estados y lógica de defensa (D3)

Cada amenaza recorre estados discretos con guardas explícitas (Figura 1). Tras un fallo de
interceptor, la transición `Enganchada → Evaluada (letal)` habilita el **re-enganche** mientras
queden interceptores y el TTI siga en ventana. La Figura 2 detalla el flujo de decisión del
control de fuego.

![Máquina de estados de las amenazas](figures/state_machine.png)

*Figura 1. Máquina de estados de las amenazas, con re-enganche tras fallo.*

![Flujo de decisión del control de fuego](figures/fire_control.png)

*Figura 2. Diagrama de flujo del control de fuego (TTI e inventario).*

Las transiciones están codificadas en `sim/state_machine.py` y se validan con pruebas unitarias:
una transición no permitida lanza `InvalidTransition`, garantizando que el diagrama y el código
sean equivalentes.

---

## 6. Validación determinística (D4)

### 6.1 Tiro parabólico en vacío

Se compara RK4 contra la solución analítica

```
r(t) = r_0 + v_0 t + ½(0, 0, −g)t²
```

para `v_0 = 100 m/s`, `θ = 45°`, `g = 9,80665 m/s²`, `Δt = 0,05 s`. El error máximo de posición
resulta del orden de **10⁻¹² m**, es decir, ruido de punto flotante: para aceleración constante
RK4 es exacto, lo que valida la implementación del integrador.

### 6.2 Convergencia con arrastre (no lineal)

Como el arrastre hace no lineal el sistema, se compara contra una solución de referencia
integrada con 16 subpasos por paso. La Tabla 1 y la Figura 3 muestran el error y el orden
observado.

| Δt (s) | Error vacío (m) | Error con arrastre (m) | Orden observado |
|---|---|---|---|
| 0,400 | 7,626·10⁻¹³ | 8,347·10⁻⁶ | — |
| 0,200 | 1,956·10⁻¹² | 5,146·10⁻⁷ | 4,02 |
| 0,100 | 9,406·10⁻¹² | 3,194·10⁻⁸ | 4,01 |
| 0,050 | 9,523·10⁻¹² | 1,991·10⁻⁹ | 4,00 |
| 0,025 | 2,470·10⁻¹¹ | 1,196·10⁻¹⁰ | 4,06 |

*Tabla 1. Validación del integrador (script `sim/validation.py`, salida `docs/validation_results.csv`).*

![Convergencia del integrador](figures/validation.png)

*Figura 3. Error de RK4 con arrastre frente a Δt (escala log–log) y referencia de pendiente 4. La
vista de validación de la aplicación web reproduce esta tabla y esta gráfica (Figura 8).*

### 6.3 Justificación del paso Δt

El orden observado ≈ 4 confirma el comportamiento teórico de RK4. Con `Δt = 0,05 s` el error de
posición es **1,99·10⁻⁹ m**, despreciable frente a las escalas del problema (cientos de metros).
Además, para evitar el *tunneling* del interceptor (que a 900 m/s avanza 45 m por paso), la
espoleta usa la distancia **segmento–punto**, no la distancia puntual. Con `R_kill = 150 m` el paso
de 45 m ya es menor que el radio, y la comprobación contra el segmento mantiene la robustez para
radios de espoleta más pequeños; así `Δt = 0,05 s` es seguro. Para Monte Carlo se usa `Δt = 0,1 s`
(error 3,19·10⁻⁸ m), que reduce a la mitad el costo sin afectar las conclusiones.

---

## 7. Monte Carlo y análisis de resultados (D5)

### 7.1 Metodología

Se ejecutan **100 corridas independientes por nivel** (`N_a = 5, 10, 20`) en modo estocástico, con
semilla derivada por corrida (`semilla_base + 7919·(i+1)`) para reproducibilidad. En cada corrida
se muestrean tipo de amenaza, azimut, alcance, punto de mira, viento, oleaje/clutter y la
resolución de `P_d`/`P_kill`. La variable de interés es la **supervivencia del buque**: una corrida
sobrevive si no hay ningún impacto.

El intervalo de confianza de Wilson al 95 % para una proporción `p = x/N` es

```
( p + z²/2N ± z·√( p(1−p)/N + z²/4N² ) ) / (1 + z²/N),   z = Φ⁻¹(1 − (1−γ)/2)
```

### 7.2 Resultados

| N_a | Supervivencia | IC 95 % | Neutralizadas (media) | Impactos (media) | Determinístico (impactos) |
|---|---|---|---|---|---|
| 5 | 1,000 | [0,963; 1,000] | 4,19 | 0,00 | 0 |
| 10 | 1,000 | [0,963; 1,000] | 8,14 | 0,00 | 0 |
| 20 | 0,210 | [0,142; 0,300] | 13,25 | 2,70 | 0 |

*Tabla 2. Monte Carlo con 100 corridas por nivel (salida `output/montecarlo.csv`). El panel Monte
Carlo de la aplicación web (Figura 7) presenta estos mismos resultados con sus IC y permite
exportarlos.*

![Supervivencia vs saturación](figures/survival_vs_na.png)

*Figura 4. Supervivencia del buque frente a la saturación, con IC al 95 % y comparación con la corrida determinística.*

### 7.3 Comparación determinística vs estocástica

En el caso determinístico (sin ruido, `P_d = P_kill = 1`) el sistema neutraliza todas las amenazas
letales para los tres niveles: la defensa es suficiente cuando no hay incertidumbre. Al introducir
estocasticidad, las amenazas que no se detectan a tiempo, los fallos de kill y el clutter consumen
interceptores adicionales; con `N_a = 20` el inventario (`N_int = 16`) se agota y la supervivencia
cae a 21,0 %. La **saturación**, no la precisión del modelo, es el factor dominante.

### 7.4 Análisis de sensibilidad

Se varió el número de interceptores con `N_a = 20` (40 corridas por valor):

| N_int | Supervivencia | IC 95 % | Impactos (media) |
|---|---|---|---|
| 8 | 0,000 | [0,000; 0,088] | 9,20 |
| 12 | 0,025 | [0,004; 0,129] | 6,10 |
| 16 | 0,175 | [0,087; 0,319] | 2,73 |
| 20 | 0,650 | [0,495; 0,779] | 0,65 |
| 24 | 0,975 | [0,871; 0,996] | 0,05 |

*Tabla 3. Sensibilidad de la supervivencia al inventario de interceptores (`N_a = 20`).*

![Sensibilidad al inventario](figures/sensitivity_interceptors.png)

*Figura 5. Supervivencia frente al número de interceptores.*

**Interpretación.** La supervivencia crece de forma monótona y marcada con el inventario: pasar
de 16 a 20 interceptores la eleva de 17,5 % a 65,0 %, y con 24 alcanza 97,5 %. Un análisis
complementario sobre `TTI_max` (20–90 s) resultó prácticamente plano (12–20 %), lo que confirma
que, bajo saturación, **el recurso limitante es el número de interceptores, no la ventana de
enganche**. La recomendación de diseño es dimensionar el inventario (o la cadencia de recarga) en
función de la saturación esperada.

---

## 8. Aplicativo web, interfaz y despliegue (A1, A7)

La entrega es una aplicación web que consume el mismo motor `sim/` mediante una API. Esto evita
duplicar la lógica de simulación y garantiza que el documento, el CLI y la interfaz produzcan los
mismos resultados.

**Escenario (Figura 6).** Escena 3D con océano, buque, amenazas coloreadas por estado, interceptores,
estelas, explosiones y anillos de alcance. El mar usa olas de Gerstner con flotación del casco
(arfada, cabeceo y balanceo) y espuma según la pendiente; el cielo incorpora luna, nubes y estrellas.
Los impactos generan bola de fuego, columna de agua, chispas, escombros, sacudida de cámara y daño
persistente en el buque (fuego, humo, ennegrecido y escora). El HUD muestra tiempo, modo, semilla,
`N_a`, conteo de estados, interceptores en vuelo y el resultado final. Un radar 2D complementa la
lectura táctica y un registro de eventos permite seguir detección, evaluación, enganche,
neutralización, re-enganche e impacto.

**Lectura interactiva.** Al hacer clic en un misil de la escena o en un contacto del radar se
selecciona la amenaza y el **Inspector** muestra velocidad, altitud, distancia al buque, TTI,
interceptor asignado y estado. La barra inferior permite alternar cámara cinematográfica, cenital,
persecución o seguimiento de la amenaza seleccionada, activar o desactivar la cámara de impacto y
recorrer la línea de tiempo, que marca los eventos de la corrida. La identificación se hace por
color de estado en estelas, radar, HUD y registro, sin etiquetas flotantes sobre la simulación.

**Monte Carlo (Figura 7).** Botones de 30 y 100 corridas por nivel, barra de progreso, tabla con IC de
Wilson, supervivencia frente a `N_a`, comparación con el caso determinístico, sensibilidad al
inventario de interceptores y exportación a CSV/JSON. El cálculo corre en segundo plano, de modo que
la interfaz sigue siendo usable.

**Validación (Figura 8).** Tabla de convergencia (error en vacío, error con arrastre, orden observado)
y gráfica log–log con la referencia O(Δt⁴); se reporta el Δt máximo recomendado y el paso usado.

**Cambio de parámetros sin recompilar (A7).** El panel permite editar `N_a`, semilla, `TTI_max`,
`R_kill`, inventario de interceptores, salva, viento y oleaje, y alternar modo
determinístico/estocástico. **Aplicar y simular** recalcula el escenario; **Guardar/Cargar JSON**
exporta e importa la configuración. La API es *stateless* y valida cada petición con
`SimulationConfig.from_dict`.

**Reproducibilidad.** La semilla base y las semillas derivadas del Monte Carlo son fijas; el modo
determinístico anula ruido, clutter y fallos. Los resultados del informe se sirven además como caché
en `/api/cache/montecarlo`.

**Despliegue (A1).** El `Dockerfile` es multi-etapa (build del frontend y runtime Python) y
`docker compose up --build` levanta la aplicación en un solo origen (FastAPI sirve `web/dist`). El
`LEEME` incluye requisitos, pasos y una corrida de ejemplo; el enlace público se añadirá allí una
vez completado el despliegue y debe permanecer activo hasta la sustentación.

**Trazabilidad.** Endpoints principales: `POST /api/simulate`, `POST /api/jobs`,
`GET /api/jobs/{id}`, `GET /api/validation`, `GET /api/config/default` y
`GET /api/cache/montecarlo`. El motor expone `sim/`, de modo que cualquier resultado de la interfaz es
reproducible desde el CLI y viceversa.

![Escenario 3D de la aplicación web](figures/web_scenario.png)

*Figura 6. Escenario 3D: buque, amenazas con color por estado, interceptores, anillos de alcance y
radar 2D.*

![Panel Monte Carlo de la aplicación web](figures/web_montecarlo.png)

*Figura 7. Panel Monte Carlo: tarjetas por nivel, supervivencia con IC, comparación determinística y
tabla exportable.*

![Vista de validación de la aplicación web](figures/web_validation.png)

*Figura 8. Vista de validación: tabla de convergencia y error vs Δt en escala log–log.*

---

## 9. Conclusiones

1. El modelo integra de forma coherente defensa, ataque y ambiente; la cinemática con gravedad y
   arrastre se integra con RK4 y se valida (orden ≈ 4, error ≈ 10⁻⁹ m a `Δt = 0,05 s`).
2. La máquina de estados, incluyendo el re-enganche, está implementada y verificada, y coincide
   con los diagramas del documento.
3. El Monte Carlo con IC de Wilson muestra una transición clara: con `N_a = 5, 10` la
   supervivencia es total; con `N_a = 20` cae a 21,0 % por saturación.
4. La sensibilidad identifica el inventario de interceptores como variable crítica; aumentar la
   ventana de TTI no compensa la falta de interceptores.
5. La aplicación web reproduce el modelo sin instalar el entorno de desarrollo, permite cambiar
   parámetros y correr Monte Carlo, y expone los resultados para descarga; el procedimiento de
   despliegue se documenta en el `LEEME`.

---

## 10. Limitaciones y trabajo futuro

- El guiado del interceptor es persecución pura; la navegación proporcional mejoraría la eficiencia
  frente a blancos maniobrables.
- El radar es fenomenológico (sin SNR ni patrón de antena); podría incorporarse un modelo de
  sección radar y fluctuaciones tipo Swerling.
- No se modela la recarga de lanzadores ni amenazas que maniobren en terminal.
- El clutter se trata como ocupación de capacidad; un modelo de densidad de falsas alarmas por
  celda enriquecería el análisis.

---

## 11. Referencias

- Anderson, J. D. (2017). *Fundamentals of Aerodynamics* (6.ª ed.). McGraw-Hill.
- Butcher, J. C. (2016). *Numerical Methods for Ordinary Differential Equations* (3.ª ed.). Wiley.
- Chapra, S. C., & Canale, R. P. (2015). *Numerical Methods for Engineers* (7.ª ed.). McGraw-Hill.
- Apache ECharts. (2024). *Apache ECharts documentation*. https://echarts.apache.org
- Docker. (2024). *Docker documentation*. https://docs.docker.com
- FastAPI. (2024). *FastAPI documentation*. https://fastapi.tiangolo.com
- React. (2024). *React documentation*. https://react.dev
- Three.js. (2024). *Three.js documentation*. https://threejs.org
- Vite. (2024). *Vite documentation*. https://vite.dev
- Wilson, E. B. (1927). Probable inference, the law of succession, and statistical inference.
  *Journal of the American Statistical Association, 22*(158), 209–212.
- Zarchan, P. (2012). *Tactical and Strategic Missile Guidance* (6.ª ed.). AIAA.

---

## 12. Declaración de uso de herramientas de IA

Para el desarrollo de este taller se utilizaron herramientas de IA como apoyo en la redacción de
borradores, la revisión del código y la generación de fragmentos de la interfaz web. Todas las
ecuaciones, parámetros y decisiones de modelado fueron contrastados con el código y verificados
mediante pruebas unitarias (`pytest`) y validación numérica (RK4 contra la solución analítica y una
referencia de paso fino). Los resultados de Monte Carlo y las figuras se obtuvieron ejecutando los
scripts del repositorio, no a partir de texto generado. Los integrantes asumen la responsabilidad
del contenido y de su defensa en la sustentación.

---

## Anexo A. Reproducibilidad

```bash
# dependencias
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
npm --prefix web ci

# pruebas, validación y CLI
python -m sim.validation                  # validación (Tabla 1, Figura 3)
python -m pytest -q                       # motor + API
python main.py --cli --mode deterministic --na 5
python main.py --mc --runs 100 --out output --sensitivity

# aplicación web (un solo origen)
npm --prefix web run build
.venv/bin/uvicorn server.main:app --port 8000   # http://localhost:8000

# alternativa con Docker
docker compose up --build                       # http://localhost:8000

# regenerar figuras, PDF y DOCX del documento
.venv/bin/pip install -r requirements-dev.txt
python scripts/make_figures.py
python scripts/make_pdf.py
python scripts/make_docx.py
```

En desarrollo también puede usarse `make dev-backend` (API en 8000) y `make dev-web` (Vite en
5173). La configuración completa está en `configs/default.json` y se edita desde la interfaz
(**Aplicar y simular**, **Guardar JSON**, **Cargar JSON**). Los resultados precalculados se sirven
desde `server/data/montecarlo.json` y la API los expone en `/api/cache/montecarlo`.
