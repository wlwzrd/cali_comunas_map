#!/usr/bin/env sh
# Genera data/geo/comuna_NN.geojson a partir de la capa oficial de barrios de IDESC.
#
# Entrada: GeoJSON de dapm:pdt_dpa_barrios_sectores descargado con srsName=EPSG:4326:
#   https://ws-idesc.cali.gov.co/geoserver/dapm/ows?service=WFS&version=1.0.0&request=GetFeature
#     &typeName=dapm:pdt_dpa_barrios_sectores&outputFormat=application/json&srsName=EPSG:4326
# Requiere mapshaper (npm i -g mapshaper@0.6.102).
#
# Uso: sh scripts/generar_geo.sh ruta/barrios.geojson
set -e
ENTRADA="$1"
SALIDA="data/geo"
mkdir -p "$SALIDA"

# Simplificación topológica (los barrios vecinos siguen compartiendo borde),
# conservando todos los barrios aunque sean pequeños.
mapshaper "$ENTRADA" \
  -filter-fields barcodigo,barcomuna \
  -rename-fields codigo=barcodigo,comuna=barcomuna \
  -simplify 8% keep-shapes \
  -clean \
  -each 'archivo = "comuna_" + comuna' \
  -split archivo \
  -each 'delete archivo' \
  -o "$SALIDA/" format=geojson extension=.geojson precision=0.00001
