// Utilidades geométricas sin dependencias (límites y punto de etiqueta).
export function limites(geo: GeoJSON.FeatureCollection): [number, number, number, number] {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const visitar = (c: unknown): void => {
    if (typeof (c as number[])[0] === 'number') {
      const [x, y] = c as number[];
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    } else (c as unknown[]).forEach(visitar);
  };
  geo.features.forEach((f) => visitar((f.geometry as GeoJSON.Polygon).coordinates));
  return [x0, y0, x1, y1];
}

/** Punto de etiqueta: centroide del anillo exterior más grande. */
export function centroide(g: GeoJSON.Geometry): [number, number] {
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
  let mejor = polys[0]?.[0] ?? [];
  let mejorA = 0;
  for (const p of polys) {
    const r = p[0];
    let a = 0, cx = 0, cy = 0;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const f = r[j][0] * r[i][1] - r[i][0] * r[j][1];
      a += f; cx += (r[j][0] + r[i][0]) * f; cy += (r[j][1] + r[i][1]) * f;
    }
    if (Math.abs(a) > Math.abs(mejorA)) { mejorA = a; mejor = [[cx / (3 * a), cy / (3 * a)]]; }
  }
  return (mejor[0] as [number, number]) ?? [0, 0];
}
