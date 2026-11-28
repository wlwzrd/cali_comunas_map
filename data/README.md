# Datos: `cali.json`

Jerarquía: **comuna → barrios → lugares de interés**. La vista `neighborhoods.html` lee este archivo.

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

`geo/comuna_NN.geojson` tiene los polígonos de los barrios y sectores de cada comuna, en latitud/longitud (EPSG:4326), con las propiedades `codigo` (código oficial, el mismo `codigo` de `cali.json`) y `comuna`. La vista de barrios los dibuja con Leaflet sobre OpenStreetMap.

Salen de la misma capa IDESC (`dapm:pdt_dpa_barrios_sectores`), descargada con `srsName=EPSG:4326`. La copia original está en `fuentes/idesc_barrios.geojson` (342 polígonos, SHA-256 `95577330dfaac8bd8492965ec6601372b1b369bfc86b4e8a4a39c6a2ed6a7b8a`). Para regenerarlos se simplifican con mapshaper conservando los bordes compartidos entre barrios:

```sh
npm i -g mapshaper@0.6.102
sh scripts/generar_geo.sh data/fuentes/idesc_barrios.geojson
```

Pasan de 1,8 MB a unos 236 KB en total (unos 13 KB por comuna).

## Lugares

`id`, `nombre` y `categoria` son obligatorios; `direccion`, `telefono`, `horario`, `lat` y `lng` son opcionales.

Categorías (`categoria`): `supermercado`, `farmacia`, `parqueadero`, `hospital`, `veterinaria`, `tienda_barrio`, `local_comercial`, `comida`. Los iconos son nombres de [Material Icons](https://fonts.google.com/icons).

## Probar en local

El navegador no deja leer el JSON si abres el HTML directo del disco. Sirve la carpeta:

```sh
python3 -m http.server
# abre http://localhost:8000
```
