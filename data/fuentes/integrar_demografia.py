"""Copia demografia_barrios.tsv en data/cali.json (bloque `demografia`).

Uso (desde la raíz del repo):
    python3 data/fuentes/integrar_demografia.py

Cada barrio recibe su bloque y cada comuna la suma de sus barrios.
"""
import csv
import json
import os

AQUI = os.path.dirname(os.path.abspath(__file__))
TSV = os.path.join(AQUI, "demografia_barrios.tsv")
JSON = os.path.join(AQUI, "..", "cali.json")

EDADES = ["0_9", "10_19", "20_29", "30_39", "40_49", "50_59", "60_69", "70_79", "80_mas"]
CONTEOS = ["poblacion", "hogares", "viviendas", "hombres", "mujeres"]


def bloque(fila):
    estratos = {str(i): int(fila["estrato_%d" % i]) for i in range(1, 7)}
    total = sum(estratos.values())
    d = {c: int(fila[c]) for c in CONTEOS}
    d["edades"] = {e: int(fila["edad_" + e]) for e in EDADES}
    d["manzanas"] = int(fila["manzanas"])
    d["predios_residenciales"] = total
    d["estratos"] = estratos
    d["estrato_predominante"] = predominante(estratos)
    return d


def predominante(estratos):
    if not sum(estratos.values()):
        return None
    return int(max(sorted(estratos), key=lambda k: estratos[k]))


def sumar(bloques):
    d = {c: sum(b[c] for b in bloques) for c in CONTEOS}
    d["edades"] = {e: sum(b["edades"][e] for b in bloques) for e in EDADES}
    d["manzanas"] = sum(b["manzanas"] for b in bloques)
    d["estratos"] = {str(i): sum(b["estratos"][str(i)] for b in bloques) for i in range(1, 7)}
    d["predios_residenciales"] = sum(d["estratos"].values())
    d["estrato_predominante"] = predominante(d["estratos"])
    return d


def main():
    with open(TSV, encoding="utf-8") as f:
        filas = {r["codigo"]: r for r in csv.DictReader(f, delimiter="\t")}
    with open(JSON, encoding="utf-8") as f:
        datos = json.load(f)

    faltan = []
    for comuna in datos["comunas"]:
        bloques = []
        for barrio in comuna["barrios"]:
            fila = filas.get(barrio["codigo"])
            if fila is None:
                faltan.append(barrio["codigo"])
                continue
            # Insertar `demografia` antes de `lugares` para que el JSON se lea mejor.
            lugares = barrio.pop("lugares", [])
            barrio.pop("demografia", None)
            barrio["demografia"] = bloque(fila)
            barrio["lugares"] = lugares
            bloques.append(barrio["demografia"])
        barrios = comuna.pop("barrios")
        comuna.pop("demografia", None)
        comuna["demografia"] = sumar(bloques)
        comuna["barrios"] = barrios

    datos["fuente_demografia"] = {
        "poblacion": {
            "nombre": "DANE - Censo Nacional de Población y Vivienda 2018, manzanas del MGN2018 integradas con el CNPV",
            "anio": 2018,
            "url": "https://geoportal.dane.gov.co/mparcgis/rest/services/MGN2018/Serv_CapaManzanaInt_2018/MapServer/0",
            "metodo": "Cada manzana urbana se asigna al barrio que contiene su punto de referencia (LATITUD, LONGITUD).",
        },
        "estrato": {
            "nombre": "IDESC - Alcaldía de Santiago de Cali, estratificación socioeconómica (capa dapm:pdt_est_estrato_urbano_expansion)",
            "actualizado": "2023-04-27",
            "url": "https://www.cali.gov.co/publicaciones/107322/estratificacion-socioeconomica-de-santiago-de-cali/",
            "servicio": "https://ws-idesc.cali.gov.co/geoserver/dapm/ows (WFS, capa dapm:pdt_est_estrato_urbano_expansion)",
            "metodo": "Cada predio residencial (estrato 1 a 6) se asigna al barrio que contiene su punto; el predominante es el de más predios.",
        },
    }
    # Mantener fuente_demografia junto a fuente_barrios.
    orden = ["version", "ciudad", "fuente_barrios", "fuente_demografia"]
    datos = {k: datos[k] for k in orden + [k for k in datos if k not in orden]}

    with open(JSON, "w", encoding="utf-8") as f:
        json.dump(datos, f, ensure_ascii=False, indent=2)
    if faltan:
        print("Barrios sin fila en el TSV:", ", ".join(faltan))


if __name__ == "__main__":
    main()
