// Acceso tipado a data/cali.json, leído en el build.
import cali from '../../data/cali.json';

export interface Demografia {
  poblacion: number;
  hogares: number;
  viviendas: number;
  hombres: number;
  mujeres: number;
  edades: Record<string, number>;
  manzanas?: number;
  estratos: Record<string, number>;
  predios_residenciales: number;
  estrato_predominante: number | null;
}

export interface Lugar {
  id: string;
  nombre: string;
  categoria: string;
  direccion?: string;
  telefono?: string;
  horario?: string;
  lat?: number;
  lng?: number;
}

export interface Barrio {
  id: string;
  codigo: string;
  nombre: string;
  tipo: 'barrio' | 'sector';
  area_m2?: number;
  plano_oficial?: string;
  demografia?: Demografia | null;
  lugares: Lugar[];
}

export interface Comuna {
  id: string;
  numero: number;
  nombre: string;
  demografia: Demografia;
  barrios: Barrio[];
}

export interface Categoria { id: string; nombre: string; icono: string }

export const DATOS = cali as unknown as {
  ciudad: string;
  fuente_barrios: { nombre: string; normativa: string; actualizado: string; url: string };
  fuente_demografia: {
    poblacion: { nombre: string; anio: number; url: string; metodo: string };
    estrato: { nombre: string; actualizado: string; url: string; metodo: string };
  };
  categorias: Categoria[];
  comunas: Comuna[];
};

export const COMUNAS = DATOS.comunas;

export const NOMBRE_ESTRATO = ['', 'Bajo-bajo', 'Bajo', 'Medio-bajo', 'Medio', 'Medio-alto', 'Alto'];

export const EDADES: [string, string][] = [
  ['0_9', '0–9'], ['10_19', '10–19'], ['20_29', '20–29'], ['30_39', '30–39'], ['40_49', '40–49'],
  ['50_59', '50–59'], ['60_69', '60–69'], ['70_79', '70–79'], ['80_mas', '80+']
];

export const miles = (n: number | null | undefined) =>
  n == null ? '—' : Math.round(n).toLocaleString('es-CO');

export const decimal = (n: number, d = 1) =>
  n.toLocaleString('es-CO', { maximumFractionDigits: d });

export const pct = (parte: number, total: number) =>
  total ? Math.round((parte * 100) / total) + ' %' : '—';

export const areaComuna = (c: Comuna) => c.barrios.reduce((t, b) => t + (b.area_m2 || 0), 0);

export const densidad = (pob: number, areaM2: number) => (areaM2 ? pob / (areaM2 / 10000) : 0);

export const plural = (n: number, uno: string, varios: string) => `${miles(n)} ${n === 1 ? uno : varios}`;

/** Fecha ISO (2026-07-24) a texto corto en español (24 jul 2026). */
export const fecha = (iso: string) =>
  new Date(iso + 'T12:00:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', '');

/** Totales de la ciudad (comunas 1 a 22). */
export function totalesCiudad(): Demografia & { area_m2: number } {
  const t: Demografia & { area_m2: number } = {
    poblacion: 0, hogares: 0, viviendas: 0, hombres: 0, mujeres: 0, edades: {}, estratos: {},
    predios_residenciales: 0, estrato_predominante: null, area_m2: 0
  };
  for (const c of COMUNAS) {
    const d = c.demografia;
    t.poblacion += d.poblacion; t.hogares += d.hogares; t.viviendas += d.viviendas;
    t.hombres += d.hombres; t.mujeres += d.mujeres; t.predios_residenciales += d.predios_residenciales;
    for (const [k, v] of Object.entries(d.edades)) t.edades[k] = (t.edades[k] || 0) + v;
    for (const [k, v] of Object.entries(d.estratos)) t.estratos[k] = (t.estratos[k] || 0) + v;
    t.area_m2 += areaComuna(c);
  }
  let max = -1;
  for (const [k, v] of Object.entries(t.estratos)) if (v > max) { max = v; t.estrato_predominante = Number(k); }
  return t;
}

/** Puesto (1 = mayor) de una comuna según un valor. */
export function puesto(c: Comuna, valor: (x: Comuna) => number) {
  return [...COMUNAS].sort((a, b) => valor(b) - valor(a)).findIndex((x) => x.numero === c.numero) + 1;
}

export const pad2 = (n: number) => String(n).padStart(2, '0');
