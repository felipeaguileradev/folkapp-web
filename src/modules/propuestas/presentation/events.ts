/**
 * Evento de ventana que avisa que cambió la cantidad de prendas pendientes
 * (p.ej. tras aprobar/rechazar), para refrescar el contador del menú.
 */
export const PROPUESTAS_CAMBIARON = "propuestas:cambiaron";

export function notificarCambioPropuestas() {
  window.dispatchEvent(new Event(PROPUESTAS_CAMBIARON));
}
