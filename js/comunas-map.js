/*
 * Mapa principal: las 22 comunas de Cali sobre OpenStreetMap (Leaflet).
 * Polígonos: data/geo/comunas.geojson (unión de los barrios oficiales de IDESC).
 * Datos: data/cali.json. Se puede colorear por estrato predominante, población
 * o densidad (bloque `demografia`), y al hacer clic se abre la comuna.
 */
(function () {
  'use strict';

  var BASE = '#E38100';
  var ESTRATO = { 1: '#c62828', 2: '#ef6c00', 3: '#f9a825', 4: '#7cb342', 5: '#0288d1', 6: '#3949ab' };
  var NOMBRE_ESTRATO = ['', 'Bajo-bajo', 'Bajo', 'Medio-bajo', 'Medio', 'Medio-alto', 'Alto'];
  // Escala secuencial (5 clases) para población y densidad
  var SECUENCIAL = ['#fff3e0', '#ffcc80', '#ffa726', '#ef6c00', '#bf360c'];

  var $ = function (id) { return document.getElementById(id); };
  var porNumero = {};
  var colores = {};
  var layer;

  function miles(n) { return Math.round(n).toLocaleString('es-CO'); }

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function valores(c) {
    var d = c.demografia || {};
    var area = c.barrios.reduce(function (t, b) { return t + (b.area_m2 || 0); }, 0);
    return {
      estrato: d.estrato_predominante,
      poblacion: d.poblacion || 0,
      densidad: area && d.poblacion ? d.poblacion / (area / 10000) : 0
    };
  }

  // Cortes por cuantiles para repartir las 22 comunas en 5 clases
  function cortes(lista) {
    var orden = lista.slice().sort(function (a, b) { return a - b; });
    var res = [];
    for (var i = 1; i < SECUENCIAL.length; i++) res.push(orden[Math.floor(i * orden.length / SECUENCIAL.length)]);
    return res;
  }

  function clase(v, cs) {
    var i = 0;
    while (i < cs.length && v >= cs[i]) i++;
    return i;
  }

  function texto(c, v) {
    if (!v.poblacion && !v.estrato) return c.nombre;
    return c.nombre + ': ' + miles(v.poblacion) + ' habitantes, ' + miles(v.densidad) + ' hab/ha' +
      (v.estrato ? ', estrato predominante ' + v.estrato + ' (' + NOMBRE_ESTRATO[v.estrato] + ')' : '');
  }

  function style(feature) {
    return {
      color: '#ffffff',
      weight: 2,
      fillColor: colores[feature.properties.comuna] || BASE,
      fillOpacity: 0.7
    };
  }

  function pintar(modo) {
    var lista = Object.keys(porNumero).map(function (k) { return porNumero[k].v[modo] || 0; });
    var cs = modo && modo !== 'estrato' ? cortes(lista) : null;

    Object.keys(porNumero).forEach(function (n) {
      var item = porNumero[n];
      var color = BASE;
      if (modo === 'estrato') color = ESTRATO[item.v.estrato] || '#bdbdbd';
      else if (cs) color = SECUENCIAL[clase(item.v[modo], cs)];
      colores[n] = color;
    });
    if (layer) layer.setStyle(style);

    var legend = '';
    if (modo === 'estrato') {
      legend = [1, 2, 3, 4, 5, 6].map(function (i) {
        return '<span><i style="background:' + ESTRATO[i] + '"></i>' + i + ' ' + NOMBRE_ESTRATO[i] + '</span>';
      }).join('');
    } else if (cs) {
      var min = Math.min.apply(null, lista), max = Math.max.apply(null, lista);
      var limites = [min].concat(cs, [max]);
      legend = SECUENCIAL.map(function (col, i) {
        return '<span><i style="background:' + col + '"></i>' + miles(limites[i]) + ' a ' + miles(limites[i + 1]) + '</span>';
      }).join('') + '<span>' + (modo === 'densidad' ? 'hab/ha' : 'habitantes') + '</span>';
    }
    $('map-legend').innerHTML = legend;
    $('map-info').textContent = '';
  }

  function onEachFeature(feature, l) {
    var item = porNumero[feature.properties.comuna];
    if (!item) return;
    l.bindTooltip(String(item.c.numero), { permanent: true, direction: 'center', className: 'comuna-label' });
    l.on({
      mouseover: function () {
        l.setStyle({ weight: 3, color: '#0d47a1', fillOpacity: 0.85 });
        l.bringToFront();
        $('map-info').textContent = texto(item.c, item.v);
      },
      mouseout: function () {
        layer.resetStyle(l);
        $('map-info').textContent = '';
      },
      click: function () {
        window.location = 'neighborhoods.html?comuna=' + item.c.numero;
      }
    });
  }

  function init(data, geo) {
    data.comunas.forEach(function (c) { porNumero[c.numero] = { c: c, v: valores(c) }; });

    var map = L.map('map', { scrollWheelZoom: false, zoomSnap: 0.25 });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · Comunas: IDESC Cali'
    }).addTo(map);

    var sel = $('map-color');
    if (!data.fuente_demografia) {
      document.querySelector('.map-tools').style.display = 'none';
    } else {
      sel.addEventListener('change', function () { pintar(this.value); });
      var f = data.fuente_demografia;
      $('map-source').innerHTML = 'Fuentes: <a target="_blank" rel="noopener" href="' + esc(f.poblacion.url) +
        '">DANE, Censo 2018</a> y <a target="_blank" rel="noopener" href="' + esc(f.estrato.url) + '">IDESC, estratificación</a>.';
    }
    pintar(data.fuente_demografia ? sel.value : '');

    layer = L.geoJSON(geo, { style: style, onEachFeature: onEachFeature }).addTo(map);
    map.fitBounds(layer.getBounds(), { padding: [10, 10] });
  }

  function fail() {
    $('map').innerHTML = '<p class="map-error">No se pudo cargar el mapa. ' +
      'Si abriste el archivo directamente desde el disco, sirve la carpeta con <code>python3 -m http.server</code>.</p>';
    document.querySelector('.map-tools').style.display = 'none';
  }

  document.addEventListener('DOMContentLoaded', function () {
    if (!window.L) { fail(); return; }
    var json = function (url) {
      return fetch(url).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
    };
    Promise.all([json('data/cali.json'), json('data/geo/comunas.geojson')])
      .then(function (res) { init(res[0], res[1]); })
      .catch(fail);
  });
})();
