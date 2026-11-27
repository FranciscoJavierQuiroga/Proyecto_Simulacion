/**
 * Reloj compartido de la simulación. La escena 3D lo avanza cada frame para
 * que cámara, buque y efectos usen el mismo instante sin depender del estado
 * de React (que se actualiza con menos frecuencia para no re-renderizar la UI).
 */
export const simClock = { current: 0 }
