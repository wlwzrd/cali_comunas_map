# Datos: `cali.json`

Jerarquía: **comuna → barrios → lugares de interés**. El sitio (Astro) lee este archivo en el build para generar la portada y una página por comuna (`/comunas/N/`), y lo publica tal cual en `/data/cali.json`.

```json
{
  "version": 1,
  "ciudad": "Santiago de Cali",
  "categorias": [{ "id": "farmacia", "nombre": "Farmacias", "icono": "local_pharmacy" }],
  "comunas": [
    {
      "id": "C17", "numero": 17, "nombre": "Comuna 17",
      "barrios": [
        {
          "id": "C17-B01", "codigo": "1701", "nombre": "La Playa", "tipo": "barrio",
          "area_m2": 24987,
          "plano_oficial": "https://idesc.cali.gov.co/download/divipola/1701.pdf",
          "lugares": [
            {
              "id": "C17-B01-L001",
              "nombre": "Droguería Ejemplo",
              "categoria": "farmacia",
              "direccion": "Calle 0 # 0-00",
              "telefono": "+57 602 000 0000",
              "horario": "Lun a Sáb 7:00 a 21:00",
              "lat": 3.37, "lng": -76.53
            }
          ]
        }
      ]
    }
  ]
}
```

## Identificadores

Cada id es único y se construye a partir del de su padre:

| Nivel   | Formato          | Ejemplo        |
|---------|------------------|----------------|
| Comuna  | `C` + 2 dígitos  | `C17`          |
| Barrio  | `<comuna>-B` + 2 últimos dígitos del código oficial | `C17-B01` (código 1701) |
| Lugar   | `<barrio>-L` + 3 | `C17-B01-L001` |

Un id no se reutiliza aunque el lugar se borre. Los números de barrio no son consecutivos porque siguen el código oficial de la Alcaldía (por ejemplo, en la Comuna 17 no existe el 1704).

## Fuente de los barrios

Los 342 barrios y sectores de las comunas 1 a 22 vienen de la capa oficial **Barrios de Santiago de Cali** del geoportal IDESC (Departamento Administrativo de Planeación), según el Decreto 0636 de 2026, actualizada el 24 de julio de 2026:

- Conjunto de datos: https://datos.cali.gov.co/dataset/servicio-wms-barrios-de-cali
- Servicio WFS (capa `dapm:pdt_dpa_barrios_sectores`): https://ws-idesc.cali.gov.co/geoserver/dapm/ows?service=WFS&version=1.0.0&request=GetFeature&typeName=dapm:pdt_dpa_barrios_sectores&outputFormat=csv&propertyName=barcodigo,barnombre,barcomuna,barcategor

La copia usada está en `fuentes/idesc_barrios_sectores.tsv`. El área (`area_m2`, campo `shape_area` de la capa, redondeado al metro cuadrado) está en `fuentes/idesc_barrios_area.tsv`, y `plano_oficial` es el PDF del plano que publica la IDESC para cada código (campo `barmapa`). Cada barrio guarda su `codigo` oficial y su `tipo`: `barrio` (324) o `sector` (18, zonas como bases militares, unidades deportivas o plantas que la Alcaldía registra aparte). Los corregimientos rurales no están incluidos.

## Polígonos de barrios (`geo/`)

`geo/comuna_NN.geojson` tiene los polígonos de los barrios y sectores de cada comuna, en latitud/longitud (EPSG:4326), con las propiedades `codigo` (código oficial, el mismo `codigo` de `cali.json`) y `comuna`. La página de cada comuna los dibuja con MapLibre sobre el mapa base de OpenFreeMap.

Salen de la misma capa IDESC (`dapm:pdt_dpa_barrios_sectores`), descargada con `srsName=EPSG:4326`. La copia original está en `fuentes/idesc_barrios.geojson` (342 polígonos, SHA-256 `95577330dfaac8bd8492965ec6601372b1b369bfc86b4e8a4a39c6a2ed6a7b8a`). Para regenerarlos se simplifican con mapshaper conservando los bordes compartidos entre barrios:

```sh
npm i -g mapshaper@0.6.102
sh scripts/generar_geo.sh data/fuentes/idesc_barrios.geojson
```

Pasan de 1,8 MB a unos 236 KB en total (unos 13 KB por comuna).

`geo/comunas.geojson` (unos 42 KB) es el contorno de las 22 comunas que usa el mapa principal. Se obtiene con el mismo script uniendo los barrios de cada comuna, así que coincide exactamente con los polígonos de los barrios. Ojo: cubre solo el área de los barrios. En comunas de ladera, como la 1, el límite oficial de la comuna puede incluir zonas sin barrio que aquí no aparecen.

## Demografía (`demografia`)

Cada barrio y cada comuna tienen un bloque `demografia`. El de la comuna es la suma de sus barrios.

```json
"demografia": {
  "poblacion": 222, "hogares": 109, "viviendas": 163, "hombres": 120, "mujeres": 102,
  "edades": { "0_9": 13, "10_19": 22, "20_29": 61, "30_39": 32, "40_49": 31,
              "50_59": 24, "60_69": 19, "70_79": 13, "80_mas": 7 },
  "manzanas": 3,
  "predios_residenciales": 86,
  "estratos": { "1": 0, "2": 0, "3": 86, "4": 0, "5": 0, "6": 0 },
  "estrato_predominante": 3
}
```

**Población (DANE, Censo 2018).** Viene de las manzanas del MGN2018 integradas con el CNPV 2018 para Cali (servicio `MGN2018/Serv_CapaManzanaInt_2018` del geoportal del DANE, municipio 76001). Cada manzana urbana se asigna al barrio que contiene su punto de referencia (`LATITUD`, `LONGITUD`) y se suman `TP27_PERSO` (personas), `TP16_HOG` (hogares), `TVIVIENDA` (viviendas), `TP32_*` (sexo) y `TP34_*` (edad). Las cifras son de 2018. De 1.770.254 personas en manzanas urbanas, 1.725.765 caen dentro de algún barrio; el resto (541 manzanas, 44.489 personas) queda en zonas fuera de los barrios oficiales.

**Estrato (IDESC).** Viene de la capa `dapm:pdt_est_estrato_urbano_expansion` (publicada el 27 de abril de 2023), que tiene un registro por predio. Se toman los predios residenciales (estrato 1 a 6), se calcula un punto por predio (promedio de los vértices de su contorno) y se asigna al barrio que lo contiene. `estrato_predominante` es el estrato con más predios. Se asignan 621.794 predios; 45.314 quedan fuera de los barrios y 11.648 no tienen geometría. No se usa el código de barrio de la capa (`estidbar`) porque sigue la DIVIPOLA anterior al Decreto 0636 de 2026.

Siete barrios o sectores no tienen predios residenciales y su `estrato_predominante` es `null` (0423, 0711, 1606, 1705, 1933, 1934 y 2114).

### Cómo regenerarlo

1. Descargar en una carpeta de trabajo (los archivos son grandes y no se guardan en el repo):
   - `barrios.geojson`: WFS `dapm:pdt_dpa_barrios_sectores` con `srsName=EPSG:4326` y `outputFormat=application/json`.
   - Estrato: WFS 2.0 `dapm:pdt_est_estrato_urbano_expansion` en GeoJSON EPSG:4326, en páginas (`startIndex`/`count`, `sortBy=estidpredi`) porque el servidor corta cada respuesta en 700.000 registros. Con él, armar `predios_puntos.csv` (`FID,lon,lat,estidestra`) solo con estratos 1 a 6.
   - `manzanas_cnpv2018_76001.geojson`: `https://geoportal.dane.gov.co/mparcgis/rest/services/MGN2018/Serv_CapaManzanaInt_2018/MapServer/0/query` con `where=MPIO_CDPMP='76001'`, `outFields=*`, `outSR=4326`, `f=geojson`, paginando de 2.000 en 2.000.
2. `python3 fuentes/agregar_demografia.py --predios predios_puntos.csv --barrios barrios.geojson --manzanas manzanas_cnpv2018_76001.geojson --salida fuentes/demografia_barrios.tsv`
3. `python3 fuentes/integrar_demografia.py` copia el TSV en `cali.json`.

## Lugares

`id`, `nombre` y `categoria` son obligatorios; `direccion`, `telefono`, `horario`, `lat` y `lng` son opcionales.

Categorías (`categoria`): `supermercado`, `farmacia`, `parqueadero`, `hospital`, `veterinaria`, `tienda_barrio`, `local_comercial`, `comida`. Los iconos son nombres de [Material Icons](https://fonts.google.com/icons).

## Probar en local

El navegador no deja leer el JSON si abres el HTML directo del disco. Sirve la carpeta:

```sh
python3 -m http.server
# abre http://localhost:8000
```
