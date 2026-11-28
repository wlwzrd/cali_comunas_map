# Cali en Datos

Comunas y barrios de Santiago de Cali: población, densidad y estrato de las 22 comunas y sus 342 barrios y sectores, con la fuente de cada dato.

Sitio estático hecho con [Astro](https://astro.build) y [MapLibre GL](https://maplibre.org). Se publica en AWS Amplify con cada push a `master` (ver `amplify.yml`).

## Desarrollo

Requiere Node 22.

```sh
npm install
npm run dev      # http://localhost:4321
npm run build    # genera dist/
```

## Estructura

- `data/`: datos abiertos (`cali.json`, polígonos en `geo/`, fuentes originales en `fuentes/`). Ver `data/README.md`. Se publican tal cual en `/data/`.
- `src/pages/`: portada (`index.astro`), una página por comuna (`comunas/[n].astro`) y el índice del buscador (`buscar.json.ts`).
- `src/components/Demografia.astro`: indicadores y gráficas de población y estrato.
- `src/styles/global.css`: sistema de diseño (tokens de color, modo claro y oscuro).
- `src/scripts/`: mapas, buscador y cambio de tema.
- `public/neighborhoods.html`: redirige los enlaces antiguos `neighborhoods.html?comuna=N` a `/comunas/N/`.
