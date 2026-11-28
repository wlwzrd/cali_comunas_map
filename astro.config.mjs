// @ts-check
import { defineConfig } from 'astro/config';
import { cp, readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const DATA = fileURLToPath(new URL('./data/', import.meta.url));

/**
 * Publica la carpeta data/ (cali.json, geo/ y fuentes/) tal cual en /data/,
 * para que el mapa la lea y cualquiera pueda descargar los datos y sus fuentes.
 */
function datosAbiertos() {
  return {
    name: 'datos-abiertos',
    hooks: {
      'astro:server:setup': ({ server }) => {
        server.middlewares.use(async (req, res, next) => {
          if (!req.url || !req.url.startsWith('/data/')) return next();
          const rel = decodeURIComponent(req.url.split('?')[0].slice('/data/'.length));
          const file = path.join(DATA, rel);
          if (!file.startsWith(DATA)) return next();
          try {
            if (!(await stat(file)).isFile()) return next();
            res.setHeader('Content-Type', file.endsWith('json') ? 'application/json' : 'text/plain; charset=utf-8');
            res.end(await readFile(file));
          } catch { next(); }
        });
      },
      'astro:build:done': async ({ dir }) => {
        await cp(DATA, fileURLToPath(new URL('./data/', dir)), { recursive: true });
      }
    }
  };
}

export default defineConfig({
  site: 'https://master.d31w9jva0xelcw.amplifyapp.com',
  trailingSlash: 'ignore',
  build: { format: 'directory' },
  integrations: [datosAbiertos()]
});
