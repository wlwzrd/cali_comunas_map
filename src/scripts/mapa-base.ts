// Mapa base vectorial (MapLibre + OpenFreeMap) que sigue el tema claro/oscuro.
// Si el mapa base no carga (sin red, bloqueado), las capas de datos se dibujan
// igual sobre un fondo liso, para que la información nunca dependa de terceros.
import maplibregl, { type Map as MLMap, type StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { esOscuro } from './tema';
import { token } from './tokens';

export { maplibregl };

const ESTILOS = {
  claro: 'https://tiles.openfreemap.org/styles/positron',
  oscuro: 'https://tiles.openfreemap.org/styles/dark'
};
const cache: Record<string, Promise<StyleSpecification | null>> = {};


function fondoLiso(): StyleSpecification {
  return {
    version: 8,
    sources: {},
    layers: [{ id: 'fondo', type: 'background', paint: { 'background-color': token('--surface-2') } }]
  };
}

function cargarEstilo(url: string) {
  cache[url] ??= Promise.race([
    fetch(url).then((r) => (r.ok ? (r.json() as Promise<StyleSpecification>) : null)),
    new Promise<null>((ok) => setTimeout(() => ok(null), 6000))
  ]).catch(() => null);
  return cache[url];
}

async function estiloActual(aviso?: HTMLElement | null) {
  const s = await cargarEstilo(esOscuro() ? ESTILOS.oscuro : ESTILOS.claro);
  if (aviso) aviso.hidden = !!s;
  return s ?? fondoLiso();
}

/**
 * Crea el mapa y llama a `instalar` cada vez que el estilo carga
 * (al inicio y en cada cambio de tema), para agregar fuentes y capas de datos.
 */
export async function crearMapa(
  contenedor: HTMLElement,
  bounds: [number, number, number, number],
  instalar: (map: MLMap) => void,
  aviso?: HTMLElement | null
) {
  const map = new maplibregl.Map({
    container: contenedor,
    style: await estiloActual(aviso),
    bounds,
    fitBoundsOptions: { padding: 16 },
    attributionControl: { compact: true, customAttribution: 'Límites: IDESC Cali' },
    cooperativeGestures: true,
    dragRotate: false,
    pitchWithRotate: false,
    locale: {
      'CooperativeGesturesHandler.WindowsHelpText': 'Usa Ctrl + rueda del ratón para acercar el mapa',
      'CooperativeGesturesHandler.MacHelpText': 'Usa ⌘ + rueda del ratón para acercar el mapa',
      'CooperativeGesturesHandler.MobileHelpText': 'Usa dos dedos para mover el mapa',
      'NavigationControl.ZoomIn': 'Acercar',
      'NavigationControl.ZoomOut': 'Alejar',
      'NavigationControl.ResetBearing': 'Orientar al norte',
      'AttributionControl.ToggleAttribution': 'Créditos del mapa'
    }
  });
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
  map.on('style.load', () => instalar(map));
  window.addEventListener('cambio-tema', async () => {
    map.setStyle(await estiloActual(aviso), { diff: false });
  });
  return map;
}
