"""Agrega estrato (IDESC) y Censo 2018 (DANE) por barrio de Cali.

Solo usa la biblioteca estándar de Python 3.

Entradas (descargadas de las fuentes oficiales, ver data/README.md):
  --predios   CSV FID,lon,lat,estidestra con un punto por predio de la capa IDESC
              dapm:pdt_est_estrato_urbano_expansion (promedio de los vértices del
              anillo exterior). Asigna cada predio por posición. Es el método usado.
  --estrato   alternativa: CSV FID,estidbar,estidestra; asigna por el código de
              barrio de la capa, que todavía usa la DIVIPOLA anterior y deja
              sin barrio cerca del 43 % de los predios.
  --barrios   GeoJSON WGS84 de la capa IDESC dapm:pdt_dpa_barrios_sectores
  --manzanas  GeoJSON WGS84 de manzanas MGN2018 integradas con CNPV 2018
              (servicio DANE MGN2018/Serv_CapaManzanaInt_2018, municipio 76001)

Salida:
  --salida    TSV con una fila por barrio (codigo oficial de 4 dígitos)

Método:
  * Estrato: cada predio residencial (estrato 1 a 6) se asigna al barrio que
    contiene su punto. El estrato predominante es el de más predios.
  * Censo: cada manzana urbana se asigna al barrio que contiene su punto
    (LATITUD, LONGITUD del DANE). Se suman sus conteos.
"""
import argparse
import csv
import json
import sys
from collections import Counter, defaultdict

CENSO = [
    ("poblacion", "TP27_PERSO"),
    ("hogares", "TP16_HOG"),
    ("viviendas", "TVIVIENDA"),
    ("hombres", "TP32_1_SEX"),
    ("mujeres", "TP32_2_SEX"),
    ("edad_0_9", "TP34_1_EDA"),
    ("edad_10_19", "TP34_2_EDA"),
    ("edad_20_29", "TP34_3_EDA"),
    ("edad_30_39", "TP34_4_EDA"),
    ("edad_40_49", "TP34_5_EDA"),
    ("edad_50_59", "TP34_6_EDA"),
    ("edad_60_69", "TP34_7_EDA"),
    ("edad_70_79", "TP34_8_EDA"),
    ("edad_80_mas", "TP34_9_EDA"),
]


def codigo(valor):
    valor = (valor or "").strip()
    return valor.zfill(4) if valor.isdigit() else valor


def anillos(geom):
    """Devuelve una lista de polígonos; cada polígono es una lista de anillos."""
    if geom["type"] == "Polygon":
        return [geom["coordinates"]]
    if geom["type"] == "MultiPolygon":
        return geom["coordinates"]
    return []


def dentro_anillo(x, y, anillo):
    dentro = False
    j = len(anillo) - 1
    for i in range(len(anillo)):
        xi, yi = anillo[i][0], anillo[i][1]
        xj, yj = anillo[j][0], anillo[j][1]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            dentro = not dentro
        j = i
    return dentro


def dentro(x, y, poligonos):
    for pol in poligonos:
        if dentro_anillo(x, y, pol[0]) and not any(dentro_anillo(x, y, h) for h in pol[1:]):
            return True
    return False


def cargar_barrios(ruta):
    with open(ruta, encoding="utf-8") as f:
        datos = json.load(f)
    barrios = []
    for feat in datos["features"]:
        pols = anillos(feat["geometry"]) if feat.get("geometry") else []
        xs = [p[0] for pol in pols for p in pol[0]]
        ys = [p[1] for pol in pols for p in pol[0]]
        if not xs:
            continue
        barrios.append((codigo(feat["properties"]["barcodigo"]), (min(xs), min(ys), max(xs), max(ys)), pols))
    return barrios


CELDA = 0.005  # grados (~550 m) para la rejilla espacial


def indexar(barrios):
    """Rejilla: celda (i, j) -> barrios cuyo bounding box la toca."""
    rejilla = defaultdict(list)
    for b in barrios:
        x0, y0, x1, y1 = b[1]
        for i in range(int(x0 // CELDA), int(x1 // CELDA) + 1):
            for j in range(int(y0 // CELDA), int(y1 // CELDA) + 1):
                rejilla[(i, j)].append(b)
    return rejilla


def ubicar(x, y, barrios, rejilla=None):
    candidatos = rejilla.get((int(x // CELDA), int(y // CELDA)), []) if rejilla is not None else barrios
    for cod, (x0, y0, x1, y1), pols in candidatos:
        if x0 <= x <= x1 and y0 <= y <= y1 and dentro(x, y, pols):
            return cod
    return None


def numero(valor):
    try:
        return int(float(valor or 0))
    except (TypeError, ValueError):
        return 0


def main():
    ap = argparse.ArgumentParser()
    fuente = ap.add_mutually_exclusive_group(required=True)
    fuente.add_argument("--estrato", nargs="+",
                        help="CSV FID,estidbar,estidestra: asigna por codigo de barrio (estidbar)")
    fuente.add_argument("--predios", nargs="+",
                        help="CSV FID,lon,lat,estidestra: asigna por posicion (punto en poligono)")
    ap.add_argument("--barrios", required=True)
    ap.add_argument("--manzanas", required=True)
    ap.add_argument("--salida", required=True)
    args = ap.parse_args()

    barrios = cargar_barrios(args.barrios)
    codigos = {b[0] for b in barrios}
    rejilla = indexar(barrios)

    # Estrato por predio residencial.
    estratos = defaultdict(Counter)
    vistos = set()
    sin_barrio = 0
    predios_fuera = 0
    for ruta in args.predios or []:
        with open(ruta, encoding="utf-8-sig", newline="") as f:
            for fila in csv.DictReader(f):
                fid = fila.get("FID")
                if fid:
                    if fid in vistos:
                        continue
                    vistos.add(fid)
                e = (fila.get("estidestra") or "").strip()
                if e not in {"1", "2", "3", "4", "5", "6"}:
                    continue
                try:
                    x, y = float(fila["lon"]), float(fila["lat"])
                except (KeyError, TypeError, ValueError):
                    predios_fuera += 1
                    continue
                cod = ubicar(x, y, barrios, rejilla)
                if cod is None:
                    predios_fuera += 1
                    continue
                estratos[cod][int(e)] += 1
    for ruta in args.estrato or []:
        with open(ruta, encoding="utf-8-sig", newline="") as f:
            for fila in csv.DictReader(f):
                fid = fila.get("FID") or fila.get("estidpredi")
                if fid:
                    if fid in vistos:
                        continue
                    vistos.add(fid)
                e = (fila.get("estidestra") or "").strip()
                if e not in {"1", "2", "3", "4", "5", "6"}:
                    continue
                cod = codigo(fila.get("estidbar"))
                if cod not in codigos:
                    sin_barrio += 1
                    continue
                estratos[cod][int(e)] += 1

    # Censo por manzana urbana.
    with open(args.manzanas, encoding="utf-8") as f:
        manzanas = json.load(f)["features"]
    censo = defaultdict(Counter)
    asignadas = fuera = 0
    pob_fuera = 0
    for feat in manzanas:
        p = feat["properties"]
        if str(p.get("CLAS_CCDGO")) != "1":
            continue
        cod = ubicar(float(p["LONGITUD"]), float(p["LATITUD"]), barrios, rejilla)
        if cod is None:
            fuera += 1
            pob_fuera += numero(p.get("TP27_PERSO"))
            continue
        asignadas += 1
        for campo, origen in CENSO:
            censo[cod][campo] += numero(p.get(origen))
        censo[cod]["manzanas"] += 1

    columnas = ["codigo", "predios_residenciales"] + ["estrato_%d" % i for i in range(1, 7)] + \
        ["estrato_predominante", "manzanas"] + [c for c, _ in CENSO]
    with open(args.salida, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f, delimiter="\t", lineterminator="\n")
        w.writerow(columnas)
        for cod in sorted(codigos):
            est = estratos[cod]
            total = sum(est.values())
            pred = max(range(1, 7), key=lambda i: (est[i], -i)) if total else ""
            w.writerow([cod, total] + [est[i] for i in range(1, 7)] + [pred, censo[cod]["manzanas"]] +
                       [censo[cod][c] for c, _ in CENSO])

    if args.predios:
        print("predios residenciales asignados por posicion:", sum(sum(c.values()) for c in estratos.values()),
              "fuera de todo barrio:", predios_fuera, file=sys.stderr)
    else:
        print("predios residenciales sin barrio valido:", sin_barrio, file=sys.stderr)
    print("manzanas urbanas asignadas:", asignadas, "fuera de barrios:", fuera,
          "poblacion fuera:", pob_fuera, file=sys.stderr)


if __name__ == "__main__":
    main()
