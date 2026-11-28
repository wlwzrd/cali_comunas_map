// Portada: coropleta de las 22 comunas, ficha lateral y tabla ordenable.
import type { Map as MLMap, ExpressionSpecification, FilterSpecification } from 'maplibre-gl';
import { token } from './tokens';
import { limites, centroide } from './geo';
// MapLibre (~1 MB) se descarga aparte, después de mostrar la página.
const cargarMapa = () => import('./mapa-base');

interface Dato { n: number; pob: number; dens: number; ep: number | null }
type Modo = 'estrato' | 'poblacion' | 'densidad';

const $ = <T extends HTMLElement>(s: string) => document.querySelector(s) as T | null;
const datos: Dato[] = JSON.parse($('#datos-mapa')?.textContent || '[]');
const porN = new Map(datos.map((d) => [d.n, d]));
const miles = (n: number) => Math.round(n).toLocaleString('es-CO');
const NOMBRE_ESTRATO = ['', 'Bajo-bajo', 'Bajo', 'Medio-bajo', 'Medio', 'Medio-alto', 'Alto'];

// Etiquetas que se tocan porque los centros de sus comunas están muy cerca.
const DESPLAZAR: Record<number, [number, number]> = { 14: [-9, 0], 21: [9, 0] };

let modo: Modo = 'estrato';
let sel = 0;
let mapa: MLMap | null = null;

const escala = () => ['--d1', '--d2', '--d3', '--d4', '--d5', '--d6'].map(token);
const secuencial = () => { const d = escala(); return [d[0], d[1], d[2], d[4], d[5]]; };

function cortes(vals: number[]) {
  const o = [...vals].sort((a, b) => a - b);
  return [1, 2, 3, 4].map((i) => o[Math.floor((i * o.length) / 5)]);
}
const clase = (v: number, cs: number[]) => { let i = 0; while (i < cs.length && v >= cs[i]) i++; return i; };
const valor = (d: Dato) => (modo === 'poblacion' ? d.pob : d.dens);

function colorDe(d: Dato) {
  if (modo === 'estrato') return escala()[(d.ep || 1) - 1];
  return secuencial()[clase(valor(d), cortes(datos.map(valor)))];
}

function expresionColor(): ExpressionSpecification {
  const pares = datos.flatMap((d) => [d.n, colorDe(d)]);
  return ['match', ['get', 'comuna'], ...pares, token('--surface-2')] as unknown as ExpressionSpecification;
}

function leyenda() {
  const el = $('#leyenda');
  if (!el) return;
  if (modo === 'estrato') {
    const d = escala();
    el.innerHTML = [1, 2, 3, 4, 5, 6].map((i) => `<span class="sw"><i style="background:${d[i - 1]}"></i>${i} ${NOMBRE_ESTRATO[i]}</span>`).join('') +
      '<span class="unit">Estrato predominante</span>';
  } else {
    const v = datos.map(valor);
    const lim = [Math.min(...v), ...cortes(v), Math.max(...v)];
    el.innerHTML = secuencial().map((c, i) => `<span class="sw"><i style="background:${c}"></i><span class="num">${miles(lim[i])}–${miles(lim[i + 1])}</span></span>`).join('') +
      `<span class="unit">${modo === 'poblacion' ? 'Habitantes' : 'Habitantes por hectárea'}</span>`;
  }
}

function pintar() {
  leyenda();
  if (!mapa?.getLayer('comunas-relleno')) return;
  mapa.setPaintProperty('comunas-relleno', 'fill-color', expresionColor());
  mapa.setFilter('comunas-sel', ['==', ['get', 'comuna'], sel]);
}

function mostrarFicha(n: number, foco = false) {
  sel = porN.has(n) ? n : 0;
  document.querySelectorAll<HTMLElement>('[data-ficha]').forEach((f) => { f.hidden = f.dataset.ficha !== String(sel); });
  document.querySelectorAll('#tabla-comunas tbody tr').forEach((tr) => tr.classList.toggle('hit', (tr as HTMLElement).dataset.n === String(sel)));
  const hash = sel ? '#comuna-' + sel : ' ';
  if (location.hash !== hash.trim()) history.replaceState(null, '', hash === ' ' ? location.pathname : hash);
  pintar();
  if (foco) { const f = $('#ficha'); f?.focus({ preventScroll: true }); f?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
}

async function iniciarMapa(geo: GeoJSON.FeatureCollection) {
  const { crearMapa, maplibregl } = await cargarMapa();
  const cont = $('#mapa');
  if (!cont) return;
  const etiquetas: GeoJSON.FeatureCollection = {
    type: 'FeatureCollection',
    features: geo.features.map((f) => ({ type: 'Feature', properties: { comuna: f.properties!.comuna }, geometry: { type: 'Point', coordinates: centroide(f.geometry) } }))
  };
  mapa = await crearMapa(cont, limites(geo), (map) => {
    map.addSource('comunas', { type: 'geojson', data: geo });
    map.addLayer({ id: 'comunas-relleno', type: 'fill', source: 'comunas', paint: { 'fill-color': expresionColor(), 'fill-opacity': 0.78 } });
    map.addLayer({ id: 'comunas-borde', type: 'line', source: 'comunas', paint: { 'line-color': token('--map-stroke'), 'line-width': 1.2 } });
    map.addLayer({ id: 'comunas-hover', type: 'line', source: 'comunas', filter: ['==', ['get', 'comuna'], -1], paint: { 'line-color': token('--map-hover'), 'line-width': 2 } });
    map.addLayer({ id: 'comunas-sel', type: 'line', source: 'comunas', filter: ['==', ['get', 'comuna'], sel], paint: { 'line-color': token('--map-hover'), 'line-width': 3.5 } });
    pintar();
  }, $('#mapa-aviso'));

  // Números de comuna como marcadores HTML: no dependen de las fuentes del mapa base
  // y se mantienen al cambiar de tema.
  for (const f of etiquetas.features) {
    const n = f.properties!.comuna as number;
    const el = document.createElement('span');
    el.className = 'etiqueta-comuna';
    el.textContent = String(n);
    el.setAttribute('aria-hidden', 'true');
    new maplibregl.Marker({ element: el, offset: DESPLAZAR[n] ?? [0, 0] }).setLngLat((f.geometry as GeoJSON.Point).coordinates as [number, number]).addTo(mapa);
    el.addEventListener('click', () => mostrarFicha(n, matchMedia('(max-width: 900px)').matches));
  }

  const popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 8 });
  mapa.on('mousemove', 'comunas-relleno', (e) => {
    const n = e.features?.[0]?.properties?.comuna as number;
    const d = porN.get(n);
    if (!d || !mapa) return;
    mapa.getCanvas().style.cursor = 'pointer';
    mapa.setFilter('comunas-hover', ['==', ['get', 'comuna'], n]);
    popup.setLngLat(e.lngLat).setHTML(`<strong>Comuna ${n}</strong><br>${miles(d.pob)} hab. · ${miles(d.dens)} hab/ha · estrato ${d.ep}`).addTo(mapa);
  });
  mapa.on('mouseleave', 'comunas-relleno', () => {
    if (!mapa) return;
    mapa.getCanvas().style.cursor = '';
    mapa.setFilter('comunas-hover', ['==', ['get', 'comuna'], -1]);
    popup.remove();
  });
  mapa.on('click', 'comunas-relleno', (e) => {
    const n = e.features?.[0]?.properties?.comuna as number;
    if (n) mostrarFicha(n, matchMedia('(max-width: 900px)').matches);
  });
}

// Selector de capa
document.querySelectorAll<HTMLButtonElement>('.seg [data-modo]').forEach((b) => b.addEventListener('click', () => {
  modo = b.dataset.modo as Modo;
  document.querySelectorAll('.seg [data-modo]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  pintar();
}));
window.addEventListener('cambio-tema', leyenda);

// Ficha
document.querySelectorAll('[data-volver]').forEach((b) => b.addEventListener('click', () => mostrarFicha(0, true)));

// Tabla ordenable
const tabla = $('#tabla-comunas');
let orden = { k: 0, dir: 1 };
tabla?.querySelector('thead')?.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest('button');
  if (!b) return;
  const k = Number(b.dataset.k);
  orden = { k, dir: orden.k === k ? -orden.dir : k === 0 ? 1 : -1 };
  const tbody = tabla.querySelector('tbody')!;
  const filas = [...tbody.querySelectorAll('tr')];
  filas.sort((a, z) => (JSON.parse(a.dataset.v!)[k] - JSON.parse(z.dataset.v!)[k]) * orden.dir);
  tbody.append(...filas);
  tabla.querySelectorAll('th').forEach((th, i) => th.setAttribute('aria-sort', i === k ? (orden.dir > 0 ? 'ascending' : 'descending') : 'none'));
});
tabla?.querySelector('tbody')?.addEventListener('click', (e) => {
  if ((e.target as HTMLElement).closest('a')) return;
  const tr = (e.target as HTMLElement).closest('tr');
  if (tr) mostrarFicha(Number(tr.dataset.n), true);
});

leyenda();
const desdeHash = () => { const m = /^#comuna-(\d+)$/.exec(location.hash); mostrarFicha(m ? Number(m[1]) : 0); };
window.addEventListener('hashchange', desdeHash);
desdeHash();

fetch('/data/geo/comunas.geojson')
  .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
  .then(iniciarMapa)
  .catch(() => {
    const aviso = $('#mapa-aviso');
    if (aviso) { aviso.hidden = false; aviso.textContent = 'No se pudo cargar el mapa. Usa la tabla de comunas, más abajo.'; }
  });
