// Buscador del encabezado: comunas, barrios y sectores. El índice (/buscar.json)
// se genera en el build y se descarga solo cuando la persona empieza a escribir.
interface Item { t: string; s: string; u: string; k: string }

const q = document.getElementById('q') as HTMLInputElement | null;
const res = document.getElementById('q-res') as HTMLUListElement | null;
let indice: Item[] | null = null;
let carga: Promise<Item[]> | null = null;
let hits: Item[] = [];
let activo = -1;

export const normalizar = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();

function cargar() {
  carga ??= fetch('/buscar.json').then((r) => r.json()).then((d: Item[]) => (indice = d));
  return carga;
}

function cerrar() {
  if (!res || !q) return;
  res.hidden = true;
  q.setAttribute('aria-expanded', 'false');
  q.removeAttribute('aria-activedescendant');
}

function marcar() {
  res?.querySelectorAll('li[data-i]').forEach((li, i) => li.setAttribute('aria-selected', String(i === activo)));
  if (activo >= 0) q?.setAttribute('aria-activedescendant', 'q-o' + activo);
}

async function mostrar() {
  if (!q || !res) return;
  const v = normalizar(q.value);
  if (!v) return cerrar();
  const idx = indice ?? (await cargar());
  if (normalizar(q.value) !== v) return;
  hits = idx.filter((x) => x.k.includes(v))
    .sort((a, b) => a.k.indexOf(v) - b.k.indexOf(v) || a.k.length - b.k.length)
    .slice(0, 8);
  activo = hits.length ? 0 : -1;
  res.replaceChildren(...(hits.length ? hits.map((h, i) => {
    const li = document.createElement('li');
    li.id = 'q-o' + i; li.setAttribute('role', 'option'); li.dataset.i = String(i);
    const a = document.createElement('span'); a.textContent = h.t;
    const b = document.createElement('small'); b.textContent = h.s;
    li.append(a, b);
    return li;
  }) : [Object.assign(document.createElement('li'), { textContent: 'Sin resultados. Prueba con otra parte del nombre.' })]));
  res.hidden = false;
  q.setAttribute('aria-expanded', 'true');
  marcar();
}

function ir(i: number) {
  const h = hits[i];
  if (h) window.location.href = h.u;
}

if (q && res) {
  q.addEventListener('focus', () => { cargar(); });
  q.addEventListener('input', mostrar);
  q.addEventListener('keydown', (e) => {
    if (res.hidden || !hits.length) { if (e.key === 'Escape') cerrar(); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      activo = (activo + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length;
      marcar();
    } else if (e.key === 'Enter') { e.preventDefault(); ir(activo); }
    else if (e.key === 'Escape') cerrar();
  });
  res.addEventListener('mousedown', (e) => {
    const li = (e.target as HTMLElement).closest('li[data-i]') as HTMLElement | null;
    if (li) { e.preventDefault(); ir(Number(li.dataset.i)); }
  });
  q.addEventListener('blur', () => setTimeout(cerrar, 150));
}
