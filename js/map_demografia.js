/*
 * Colorea las comunas del mapa por estrato predominante, población o densidad,
 * con los datos del bloque `demografia` de data/cali.json.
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

  function miles(n) { return Math.round(n).toLocaleString('es-CO'); }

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
    return c.nombre + ': ' + miles(v.poblacion) + ' habitantes, ' + miles(v.densidad) + ' hab/ha' +
      (v.estrato ? ', estrato predominante ' + v.estrato + ' (' + NOMBRE_ESTRATO[v.estrato] + ')' : '');
  }

  function pintar(modo) {
    var lista = Object.keys(porNumero).map(function (k) { return porNumero[k].v[modo] || 0; });
    var cs = modo && modo !== 'estrato' ? cortes(lista) : null;

    zones.forEach(function (el) {
      var item = porNumero[comunaNumber(el)];
      var color = BASE;
      if (item && modo === 'estrato') color = ESTRATO[item.v.estrato] || '#bdbdbd';
      else if (item && cs) color = SECUENCIAL[clase(item.v[modo], cs)];
      el.data('fill', color);
      el.attr({ fill: color, title: item ? texto(item.c, item.v) : el.attr('title') });
    });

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

  function init(data) {
    data.comunas.forEach(function (c) { porNumero[c.numero] = { c: c, v: valores(c) }; });

    zones.forEach(function (el) {
      el.hover(function () {
        var item = porNumero[comunaNumber(this)];
        if (item) $('map-info').textContent = texto(item.c, item.v);
      }, function () { $('map-info').textContent = ''; });
    });

    var sel = $('map-color');
    sel.addEventListener('change', function () { pintar(this.value); });
    pintar(sel.value);

    var f = data.fuente_demografia;
    if (f) {
      $('map-source').innerHTML = 'Fuentes: <a target="_blank" rel="noopener" href="' + f.poblacion.url +
        '">DANE, Censo 2018</a> y <a target="_blank" rel="noopener" href="' + f.estrato.url + '">IDESC, estratificación</a>.';
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    if (typeof zones === 'undefined') return;
    fetch('data/cali.json')
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (data) {
        if (!data.fuente_demografia) { document.querySelector('.map-tools').style.display = 'none'; return; }
        init(data);
      })
      .catch(function () { document.querySelector('.map-tools').style.display = 'none'; });
  });
})();
