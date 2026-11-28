// Lee un token de color del sistema de diseño (cambia con el tema).
export function token(nombre: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(nombre).trim();
}
