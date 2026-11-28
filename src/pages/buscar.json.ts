// Índice del buscador: una entrada por comuna y por barrio o sector.
import { COMUNAS, miles } from '../lib/datos';

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export function GET() {
  const items: { t: string; s: string; u: string; k: string }[] = [];
  for (const c of COMUNAS) {
    items.push({ t: c.nombre, s: `${miles(c.demografia.poblacion)} hab.`, u: `/comunas/${c.numero}/`, k: norm(c.nombre) });
    for (const b of c.barrios) {
      items.push({
        t: b.nombre,
        s: `${c.nombre}${b.tipo === 'sector' ? ' · sector' : ''}`,
        u: `/comunas/${c.numero}/?barrio=${b.codigo}`,
        k: norm(b.nombre)
      });
    }
  }
  return new Response(JSON.stringify(items), { headers: { 'Content-Type': 'application/json' } });
}
