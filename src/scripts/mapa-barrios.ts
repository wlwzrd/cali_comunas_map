// Página de comuna: mapa de barrios, ficha del barrio seleccionado y tabla filtrable.
import type { Map as MLMap, ExpressionSpecification, FilterSpecification } from 'maplibre-gl';
import { token } from './tokens';
import { limites } from './geo';
// MapLibre (~1 MB) se descarga aparte, después de mostrar la página.
const cargarMapa = () => import('./mapa-base');

const $ = <T extends HTMLElement>(s: string) => document.querySelector(s) as T | null;
const cont = $('#mapa-barrios');
const tipos: Record<string, string> = JSON.parse($('#tipos-barrio')?.textContent || '{}');
const nombres = new Map<string, string>();
document.querySelectorAll<HTMLElement>('[data-detalle]').forEach((d) => {
  if (d.dataset.detalle) nombres.set(d.dataset.detalle, d.querySelector('h2')?.textContent || '');
});

let sel = '';
let mapa: MLMap | null = null;
let geo: GeoJSON.FeatureCollection | null = null;

function filtroSel() {
  return ['==', ['get', 'codigo'], sel] as FilterSpecification;
}

function seleccionar(codigo: string, opciones: { foco?: boolean; volar?: boolean } = {}) {
  sel = nombres.has(codigo) ? codigo : '';
  document.querySelectorAll<HTMLElement>('[data-detalle]').forEach((d) => { d.hidden = d.dataset.detalle !== sel; });
  document.querySelectorAll<HTMLElement>('#tabla-barrios tbody tr').forEach((tr) => tr.classList.toggle('hit', tr.dataset.codigo === sel));
  const url = new URL(location.href);
  if (sel) url.searchParams.set('barrio', sel); else url.searchParams.delete('barrio');
  history.replaceState(null, '', url);
  if (mapa?.getLayer('barrios-sel')) {
    mapa.setFilter('barrios-sel', filtroSel());
    mapa.setFilter('barrios-sel-relleno', filtroSel());
  }
  if (opciones.volar && mapa && geo) {
    const f = geo.features.find((x) => x.properties?.codigo === sel);
    if (f) mapa.fitBounds(limites({ type: 'FeatureCollection', features: [f] }), { padding: 60, maxZoom: 16 });
    else mapa.fitBounds(limites(geo), { padding: 16 });
  }
  if (opciones.foco) {
    const d = $('#detalle');
    d?.focus({ preventScroll: true });
    d?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}

async function iniciarMapa(datos: GeoJSON.FeatureCollection) {
  const { crearMapa, maplibregl } = await cargarMapa();
  if (!cont) return;
  geo = datos;
  geo.features.forEach((f) => { f.properties = { ...f.properties, tipo: tipos[f.properties?.codigo] || 'barrio' }; });
  const esSector = ['==', ['get', 'tipo'], 'sector'] as ExpressionSpecification;
  mapa = await crearMapa(cont, limites(geo), (map) => {
    map.addSource('barrios', { type: 'geojson', data: geo! });
    map.addLayer({ id: 'barrios-relleno', type: 'fill', source: 'barrios', paint: {
      'fill-color': ['case', esSector, token('--sector'), token('--d4')],
      'fill-opacity': 0.22
    } });
    map.addLayer({ id: 'barrios-borde', type: 'line', source: 'barrios', filter: ['!', esSector], paint: { 'line-color': token('--d5'), 'line-width': 1.4 } });
    map.addLayer({ id: 'sectores-borde', type: 'line', source: 'barrios', filter: esSector, paint: { 'line-color': token('--sector'), 'line-width': 1.6, 'line-dasharray': [2, 2] } });
    map.addLayer({ id: 'barrios-hover', type: 'fill', source: 'barrios', filter: ['==', ['get', 'codigo'], ''], paint: { 'fill-color': token('--accent'), 'fill-opacity': 0.18 } });
    map.addLayer({ id: 'barrios-sel-relleno', type: 'fill', source: 'barrios', filter: filtroSel(), paint: { 'fill-color': token('--accent'), 'fill-opacity': 0.4 } });
    map.addLayer({ id: 'barrios-sel', type: 'line', source: 'barrios', filter: filtroSel(), paint: { 'line-color': token('--accent'), 'line-width': 3 } });
  }, $('#mapa-aviso'));

  const popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 8 });
  mapa.on('mousemove', 'barrios-relleno', (e) => {
    const c = e.features?.[0]?.properties?.codigo as string;
    if (!c || !mapa) return;
    mapa.getCanvas().style.cursor = 'pointer';
    mapa.setFilter('barrios-hover', ['==', ['get', 'codigo'], c]);
    const el = document.createElement('div');
    el.innerHTML = '<strong></strong>';
    el.querySelector('strong')!.textContent = nombres.get(c) || c;
    if (tipos[c] === 'sector') el.append(' (sector)');
    popup.setLngLat(e.lngLat).setDOMContent(el).addTo(mapa);
  });
  mapa.on('mouseleave', 'barrios-relleno', () => {
    if (!mapa) return;
    mapa.getCanvas().style.cursor = '';
    mapa.setFilter('barrios-hover', ['==', ['get', 'codigo'], '']);
    popup.remove();
  });
  mapa.on('click', 'barrios-relleno', (e) => {
    const c = e.features?.[0]?.properties?.codigo as string;
    if (c) seleccionar(c, { foco: matchMedia('(max-width: 900px)').matches });
  });
  if (sel) seleccionar(sel, { volar: true });
}

// Tabla: clic en fila o enlace selecciona el barrio sin recargar.
$('#tabla-barrios')?.querySelector('tbody')?.addEventListener('click', (e) => {
  const tr = (e.target as HTMLElement).closest('tr') as HTMLElement | null;
  if (!tr?.dataset.codigo) return;
  e.preventDefault();
  seleccionar(tr.dataset.codigo, { foco: true, volar: true });
});

// Filtro de la tabla
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
$<HTMLInputElement>('#filtro')?.addEventListener('input', (e) => {
  const v = norm((e.target as HTMLInputElement).value);
  let visibles = 0;
  document.querySelectorAll<HTMLElement>('#tabla-barrios tbody tr').forEach((tr) => {
    const ok = !v || (tr.dataset.k || '').includes(v);
    tr.hidden = !ok;
    if (ok) visibles++;
  });
  const sin = $('#sin-filas');
  if (sin) sin.hidden = visibles > 0;
});

// Volver al resumen y filtros de lugares
document.addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  if (t.closest('[data-volver]')) { seleccionar('', { foco: true, volar: true }); return; }
  const chip = t.closest('.chip') as HTMLButtonElement | null;
  if (chip) {
    const caja = chip.closest('[data-detalle]')!;
    caja.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
    caja.querySelectorAll<HTMLElement>('.lugares li').forEach((li) => { li.hidden = !!chip.dataset.cat && li.dataset.cat !== chip.dataset.cat; });
  }
});

// Cambiar de comuna
$<HTMLSelectElement>('#otra-comuna')?.addEventListener('change', (e) => {
  location.href = `/comunas/${(e.target as HTMLSelectElement).value}/`;
});

seleccionar(new URLSearchParams(location.search).get('barrio') || '');

if (cont?.dataset.geo) {
  fetch(cont.dataset.geo)
    .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
    .then(iniciarMapa)
    .catch(() => {
      const aviso = $('#mapa-aviso');
      if (aviso) { aviso.hidden = false; aviso.textContent = 'No se pudo cargar el mapa. Usa la tabla de barrios, más abajo.'; }
    });
}
