// Mapa del sitio para buscadores: portada, páginas institucionales, comunas y barrios.
import { COMUNAS } from '../lib/datos';

export function GET({ site }: { site: URL }) {
  const rutas = ['/', '/acerca/', '/accesibilidad/', '/privacidad/', '/terminos/',
    ...COMUNAS.map((c) => `/comunas/${c.numero}/`),
    ...COMUNAS.flatMap((c) => c.barrios.map((b) => `/barrios/${b.codigo}/`))];
  const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    rutas.map((r) => `  <url><loc>${new URL(r, site).href}</loc></url>`).join('\n') + '\n</urlset>\n';
  return new Response(xml, { headers: { 'Content-Type': 'application/xml' } });
}
