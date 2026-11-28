// Página de barrio: el barrio resaltado dentro de su comuna; los vecinos llevan a su página.
import { token } from './tokens';
import { limites } from './geo';

const cont = document.getElementById('mapa-barrio');

async function iniciar(geo: GeoJSON.FeatureCollection) {
  if (!cont) return;
  const { crearMapa, maplibregl } = await import('./mapa-base');
  const codigo = cont.dataset.codigo!;
  const propio = geo.features.find((f) => f.properties?.codigo === codigo);
  const caja = propio ? limites({ type: 'FeatureCollection', features: [propio] }) : limites(geo);
  const es = ['==', ['get', 'codigo'], codigo] as maplibregl.ExpressionSpecification;
  const mapa = await crearMapa(cont, caja, (map) => {
    map.addSource('barrios', { type: 'geojson', data: geo });
    map.addLayer({ id: 'otros', type: 'fill', source: 'barrios', filter: ['!', es], paint: { 'fill-color': token('--d4'), 'fill-opacity': 0.12 } });
    map.addLayer({ id: 'otros-borde', type: 'line', source: 'barrios', filter: ['!', es], paint: { 'line-color': token('--d5'), 'line-width': 1 } });
    map.addLayer({ id: 'propio', type: 'fill', source: 'barrios', filter: es, paint: { 'fill-color': token('--accent'), 'fill-opacity': 0.4 } });
    map.addLayer({ id: 'propio-borde', type: 'line', source: 'barrios', filter: es, paint: { 'line-color': token('--accent'), 'line-width': 3 } });
  }, document.getElementById('mapa-aviso'));
  mapa.fitBounds(caja, { padding: 80, maxZoom: 16, duration: 0 });
  mapa.on('mouseenter', 'otros', () => { mapa.getCanvas().style.cursor = 'pointer'; });
  mapa.on('mouseleave', 'otros', () => { mapa.getCanvas().style.cursor = ''; });
  mapa.on('click', 'otros', (e) => {
    const c = e.features?.[0]?.properties?.codigo;
    if (c) location.href = `/barrios/${c}/`;
  });
}

if (cont?.dataset.geo) {
  fetch(cont.dataset.geo)
    .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
    .then(iniciar)
    .catch(() => {
      const aviso = document.getElementById('mapa-aviso');
      if (aviso) { aviso.hidden = false; aviso.textContent = 'No se pudo cargar el mapa.'; }
    });
}
