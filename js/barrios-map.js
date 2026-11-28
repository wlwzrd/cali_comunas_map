/*
 * Mapa de barrios de una comuna (Leaflet + OpenStreetMap).
 * Lee data/geo/comuna_NN.geojson: polígonos simplificados en EPSG:4326 con la
 * propiedad `codigo` (código oficial IDESC del barrio).
 *
 * Uso desde neighborhoods.js:
 *   BarriosMap.init('barrios-map', function (codigo) { ... });
 *   BarriosMap.update(comuna, barrioSeleccionado);
 */
(function () {
  'use strict';

  var COLORS = {
    barrio: { line: '#e65100', fill: '#fb8c00' },
    sector: { line: '#00695c', fill: '#26a69a' },
    selected: { line: '#0d47a1', fill: '#1565c0' }
  };

  var map, layer, onSelect, box;
  var currentComuna = null;
  var selectedCodigo = null;
  var barriosPorCodigo = {};
  var request = 0;

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function style(feature) {
    var codigo = feature.properties.codigo;
    var b = barriosPorCodigo[codigo] || {};
    var sector = b.tipo === 'sector';
    var c = codigo === selectedCodigo ? COLORS.selected : (sector ? COLORS.sector : COLORS.barrio);
    return {
      color: c.line,
      weight: codigo === selectedCodigo ? 3 : 1.5,
      dashArray: sector && codigo !== selectedCodigo ? '4 4' : null,
      fillColor: c.fill,
      fillOpacity: codigo === selectedCodigo ? 0.45 : 0.18
    };
  }

  function restyle() {
    if (!layer) return;
    layer.setStyle(style);
    layer.eachLayer(function (l) {
      if (l.feature.properties.codigo === selectedCodigo) l.bringToFront();
    });
  }

  function onEachFeature(feature, l) {
    var b = barriosPorCodigo[feature.properties.codigo];
    if (!b) return;
    l.bindTooltip(esc(b.nombre) + (b.tipo === 'sector' ? ' <small>(sector)</small>' : ''), { sticky: true });
    l.on({
      mouseover: function () { if (feature.properties.codigo !== selectedCodigo) l.setStyle({ fillOpacity: 0.35, weight: 2.5 }); },
      mouseout: function () { layer.resetStyle(l); },
      click: function () { if (onSelect) onSelect(b.id); }
    });
  }

  function setMessage(text) {
    var msg = box.querySelector('.nb-map-msg');
    msg.textContent = text || '';
    msg.classList.toggle('hide', !text);
  }

  function load(comuna) {
    var id = ++request;
    if (layer) { map.removeLayer(layer); layer = null; }
    setMessage('Cargando mapa…');

    fetch('data/geo/comuna_' + pad(comuna.numero) + '.geojson')
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (geo) {
        if (id !== request) return;
        layer = L.geoJSON(geo, { style: style, onEachFeature: onEachFeature }).addTo(map);
        map.fitBounds(layer.getBounds(), { padding: [12, 12] });
        restyle();
        setMessage('');
      })
      .catch(function () {
        if (id !== request) return;
        setMessage('El mapa de barrios de esta comuna no está disponible.');
      });
  }

  window.BarriosMap = {
    init: function (elementId, selectCallback) {
      box = document.getElementById(elementId);
      if (!box || !window.L) { if (box) box.classList.add('hide'); return; }
      onSelect = selectCallback;
      map = L.map(box.querySelector('.nb-map-canvas'), { scrollWheelZoom: false, zoomSnap: 0.25 });
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · Barrios: IDESC Cali'
      }).addTo(map);
    },

    update: function (comuna, barrio) {
      if (!map) return;
      selectedCodigo = barrio ? barrio.codigo : null;
      if (comuna !== currentComuna) {
        currentComuna = comuna;
        barriosPorCodigo = {};
        comuna.barrios.forEach(function (b) { barriosPorCodigo[b.codigo] = b; });
        load(comuna);
      } else {
        restyle();
      }
    }
  };
})();
