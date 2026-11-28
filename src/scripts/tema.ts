// Botón de tema: alterna claro/oscuro, recuerda la elección y avisa a los mapas.
const root = document.documentElement;
const media = matchMedia('(prefers-color-scheme: dark)');

export function esOscuro() {
  const t = root.dataset.theme;
  return t ? t === 'dark' : media.matches;
}

function etiqueta() {
  const l = document.getElementById('tema-l');
  if (l) l.textContent = esOscuro() ? 'Claro' : 'Oscuro';
}

function avisar() {
  etiqueta();
  window.dispatchEvent(new CustomEvent('cambio-tema'));
}

document.getElementById('tema')?.addEventListener('click', () => {
  root.dataset.theme = esOscuro() ? 'light' : 'dark';
  try { localStorage.setItem('cali-tema', root.dataset.theme); } catch { /* sin almacenamiento */ }
  avisar();
});
media.addEventListener('change', () => { if (!root.dataset.theme) avisar(); });
etiqueta();
