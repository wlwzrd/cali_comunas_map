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
          "id": "C17-B01", "nombre": "La Playa",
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
| Barrio  | `<comuna>-B` + 2 | `C17-B01`      |
| Lugar   | `<barrio>-L` + 3 | `C17-B01-L001` |

Un id no se reutiliza aunque el lugar se borre.

## Lugares

`id`, `nombre` y `categoria` son obligatorios; `direccion`, `telefono`, `horario`, `lat` y `lng` son opcionales.

Categorías (`categoria`): `supermercado`, `farmacia`, `parqueadero`, `hospital`, `veterinaria`, `tienda_barrio`, `local_comercial`, `comida`. Los iconos son nombres de [Material Icons](https://fonts.google.com/icons).

## Probar en local

El navegador no deja leer el JSON si abres el HTML directo del disco. Sirve la carpeta:

```sh
python3 -m http.server
# abre http://localhost:8000
```
