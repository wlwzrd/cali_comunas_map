/*
 * Vista de barrios: lee data/cali.json y muestra los barrios de una comuna
 * y los lugares de interés de cada barrio, filtrables por categoría.
 *
 * URL: neighborhoods.html?comuna=17&barrio=C17-B01
 */
(function () {
  'use strict';

  var DATA_URL = 'data/cali.json';

  var state = {
    data: null,
    comuna: null,
    barrio: null,
    categoria: 'todas',
    filtro: ''
  };

  var $ = function (id) { return document.getElementById(id); };

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function normalize(text) {
    return String(text).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  }

  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }

  // 1 hectárea = 10.000 m²; formato colombiano (coma decimal, punto de miles)
  function hectareas(m2) {
    var ha = m2 / 10000;
    return ha.toLocaleString('es-CO', { maximumFractionDigits: ha < 10 ? 1 : 0 }) + ' ha';
  }

  function miles(n) { return Number(n).toLocaleString('es-CO'); }

  function pct(parte, total) {
    if (!total) return '0 %';
    var v = parte * 100 / total;
    return v.toLocaleString('es-CO', { maximumFractionDigits: v < 10 ? 1 : 0 }) + ' %';
  }

  var ESTRATOS = ['', 'Bajo-bajo', 'Bajo', 'Medio-bajo', 'Medio', 'Medio-alto', 'Alto'];
  var EDADES = [['0_9', '0-9'], ['10_19', '10-19'], ['20_29', '20-29'], ['30_39', '30-39'], ['40_49', '40-49'],
    ['50_59', '50-59'], ['60_69', '60-69'], ['70_79', '70-79'], ['80_mas', '80+']];

  function areaComuna(c) {
    return c.barrios.reduce(function (t, b) { return t + (b.area_m2 || 0); }, 0);
  }

  // Bloque de demografía (Censo 2018 + estrato) para un barrio o una comuna.
  function renderDemografia(d, areaM2) {
    if (!d) return '';
    var fuente = state.data.fuente_demografia || {};
    var tarjetas = [];
    function tarjeta(icono, valor, etiqueta) {
      tarjetas.push('<div class="dm-card"><i class="material-icons">' + icono + '</i><strong>' + valor +
        '</strong><span>' + etiqueta + '</span></div>');
    }
    tarjeta('groups', miles(d.poblacion), 'habitantes');
    tarjeta('family_restroom', miles(d.hogares), 'hogares');
    tarjeta('house', miles(d.viviendas), 'viviendas');
    if (areaM2 && d.poblacion) {
      tarjeta('density_medium', miles(Math.round(d.poblacion / (areaM2 / 10000))), 'hab/ha');
    }
    if (d.hogares) {
      tarjeta('person', (d.poblacion / d.hogares).toLocaleString('es-CO', { maximumFractionDigits: 1 }), 'personas por hogar');
    }

    var html = '<section class="dm"><h5 class="dm-title"><i class="material-icons">insights</i>Demografía</h5>';

    if (d.poblacion) {
      html += '<div class="dm-cards">' + tarjetas.join('') + '</div>';
      var sexo = d.hombres + d.mujeres;
      html += '<div class="dm-row"><h6>Sexo</h6><div class="dm-sexo">' +
        '<span class="dm-sexo-m" style="width:' + (sexo ? d.mujeres * 100 / sexo : 50) + '%"></span>' +
        '<span class="dm-sexo-h"></span></div>' +
        '<div class="dm-legend"><span><i class="dm-dot m"></i>Mujeres ' + pct(d.mujeres, sexo) + '</span>' +
        '<span><i class="dm-dot h"></i>Hombres ' + pct(d.hombres, sexo) + '</span></div></div>';

      var maxEdad = Math.max.apply(null, EDADES.map(function (e) { return d.edades[e[0]] || 0; })) || 1;
      html += '<div class="dm-row"><h6>Edades</h6><div class="dm-edades">' + EDADES.map(function (e) {
        var n = d.edades[e[0]] || 0;
        return '<div class="dm-edad"><span class="dm-edad-label">' + e[1] + '</span>' +
          '<span class="dm-edad-bar"><span style="width:' + (n * 100 / maxEdad) + '%"></span></span>' +
          '<span class="dm-edad-val">' + pct(n, d.poblacion) + '</span></div>';
      }).join('') + '</div></div>';
    } else {
      html += '<p class="dm-nodata">El Censo 2018 no registra población en este territorio.</p>';
    }

    if (d.predios_residenciales) {
      var segs = '', leyenda = '';
      for (var i = 1; i <= 6; i++) {
        var n = d.estratos[String(i)] || 0;
        if (n) segs += '<span class="e' + i + '" style="width:' + (n * 100 / d.predios_residenciales) +
          '%" title="Estrato ' + i + ': ' + pct(n, d.predios_residenciales) + '"></span>';
        if (n) leyenda += '<span' + (i === d.estrato_predominante ? ' class="pred"' : '') + '><i class="dm-dot e' + i + '"></i>' +
          i + ' ' + ESTRATOS[i] + ' ' + pct(n, d.predios_residenciales) + '</span>';
      }
      html += '<div class="dm-row"><h6>Estrato <span class="dm-pred e' + d.estrato_predominante + '">Predomina ' +
        d.estrato_predominante + ' · ' + ESTRATOS[d.estrato_predominante] + '</span></h6>' +
        '<div class="dm-estratos">' + segs + '</div><div class="dm-legend">' + leyenda + '</div>' +
        '<p class="dm-note">' + plural(d.predios_residenciales, 'predio residencial', 'predios residenciales').replace(/^\d+/, miles(d.predios_residenciales)) + '</p></div>';
    } else {
      html += '<p class="dm-nodata">No hay predios residenciales estratificados.</p>';
    }

    html += '<p class="dm-source">Fuentes: ' +
      (fuente.poblacion ? '<a target="_blank" rel="noopener" href="' + esc(fuente.poblacion.url) + '">DANE, Censo 2018</a>' : 'DANE, Censo 2018') +
      ' (población por manzana) y ' +
      (fuente.estrato ? '<a target="_blank" rel="noopener" href="' + esc(fuente.estrato.url) + '">IDESC, estratificación</a>' : 'IDESC, estratificación') +
      ' (predios residenciales).</p></section>';
    return html;
  }

  function getParams() {
    var params = {};
    window.location.search.replace(/^\?/, '').split('&').forEach(function (pair) {
      if (!pair) return;
      var kv = pair.split('=');
      params[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || '');
    });
    return params;
  }

  function updateUrl() {
    if (!window.history || !window.history.replaceState) return;
    var q = '?comuna=' + state.comuna.numero;
    if (state.barrio) q += '&barrio=' + encodeURIComponent(state.barrio.id);
    window.history.replaceState(null, '', q);
  }

  function categoria(id) {
    var cats = state.data.categorias;
    for (var i = 0; i < cats.length; i++) if (cats[i].id === id) return cats[i];
    return { id: id, nombre: id, icono: 'place' };
  }

  function contarLugares(comuna) {
    return comuna.barrios.reduce(function (t, b) { return t + (b.lugares || []).length; }, 0);
  }

  /* ---------- Render ---------- */

  function renderSelect() {
    var sel = $('comuna-select');
    sel.innerHTML = state.data.comunas.map(function (c) {
      return '<option value="' + c.numero + '"' + (c === state.comuna ? ' selected' : '') + '>' +
        esc(c.nombre) + '</option>';
    }).join('');
  }

  function renderHeader() {
    var c = state.comuna;
    document.title = c.nombre + ' | Santiago de Cali';
    var nSectores = c.barrios.filter(function (b) { return b.tipo === 'sector'; }).length;
    var nBarrios = c.barrios.length - nSectores;
    var areaTotal = c.barrios.reduce(function (t, b) { return t + (b.area_m2 || 0); }, 0);
    $('comuna-title').textContent = c.nombre;
    $('crumb-comuna').textContent = c.nombre;
    $('comuna-stats').innerHTML =
      '<span class="nb-stat"><i class="material-icons">home_work</i>' + plural(nBarrios, 'barrio', 'barrios') + '</span>' +
      (nSectores ? '<span class="nb-stat sector"><i class="material-icons">domain</i>' + plural(nSectores, 'sector', 'sectores') + '</span>' : '') +
      (areaTotal ? '<span class="nb-stat"><i class="material-icons">square_foot</i>' + hectareas(areaTotal) + '</span>' : '') +
      (c.demografia && c.demografia.poblacion ? '<span class="nb-stat"><i class="material-icons">groups</i>' + miles(c.demografia.poblacion) + ' habitantes</span>' : '') +
      (c.demografia && c.demografia.estrato_predominante ? '<span class="nb-stat"><i class="material-icons">stairs</i>Estrato predominante ' + c.demografia.estrato_predominante + '</span>' : '') +
      '<span class="nb-stat"><i class="material-icons">place</i>' + plural(contarLugares(c), 'lugar', 'lugares') + '</span>';

    var crumbWrap = $('crumb-barrio-wrap');
    if (state.barrio) {
      $('crumb-barrio').textContent = state.barrio.nombre;
      crumbWrap.classList.remove('hide');
    } else {
      crumbWrap.classList.add('hide');
    }
  }

  function renderBarrios() {
    var list = $('barrio-list');
    var barrios = state.comuna.barrios;

    if (!barrios.length) {
      list.innerHTML = '<li class="nb-list-empty">Aún no hay barrios registrados para esta comuna.</li>';
      return;
    }

    var f = normalize(state.filtro);
    var visibles = barrios.filter(function (b) { return !f || normalize(b.nombre).indexOf(f) !== -1; });

    if (!visibles.length) {
      list.innerHTML = '<li class="nb-list-empty">Ningún barrio coincide con la búsqueda.</li>';
      return;
    }

    function item(b) {
      var n = (b.lugares || []).length;
      var sector = b.tipo === 'sector';
      var active = state.barrio && state.barrio.id === b.id ? ' active' : '';
      return '<li><button type="button" class="nb-barrio' + (sector ? ' is-sector' : '') + active +
        '" data-id="' + esc(b.id) + '">' +
        (sector ? '<i class="material-icons nb-sector-icon">domain</i>' : '') +
        '<span class="nb-barrio-name">' + esc(b.nombre) + '</span>' +
        (b.demografia && b.demografia.estrato_predominante ?
          '<span class="nb-estrato e' + b.demografia.estrato_predominante + '" title="Estrato predominante ' +
          b.demografia.estrato_predominante + '">E' + b.demografia.estrato_predominante + '</span>' : '') +
        '<span class="nb-count' + (n ? '' : ' zero') + '">' + n + '</span>' +
        '</button></li>';
    }

    var soloBarrios = visibles.filter(function (b) { return b.tipo !== 'sector'; });
    var sectores = visibles.filter(function (b) { return b.tipo === 'sector'; });

    list.innerHTML = soloBarrios.map(item).join('') +
      (sectores.length ?
        '<li class="nb-group-title"><i class="material-icons">domain</i>Sectores' +
        '<span>Zonas especiales registradas por la Alcaldía</span></li>' + sectores.map(item).join('') : '');
  }

  function renderLugar(l) {
    var cat = categoria(l.categoria);
    var meta = [];
    if (l.direccion) meta.push('<span><i class="material-icons">location_on</i>' + esc(l.direccion) + '</span>');
    if (l.telefono) meta.push('<span><i class="material-icons">phone</i><a href="tel:' + esc(l.telefono) + '">' + esc(l.telefono) + '</a></span>');
    if (l.horario) meta.push('<span><i class="material-icons">schedule</i>' + esc(l.horario) + '</span>');
    if (l.lat != null && l.lng != null) {
      meta.push('<span><i class="material-icons">map</i><a target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat=' +
        encodeURIComponent(l.lat) + '&mlon=' + encodeURIComponent(l.lng) + '#map=18/' +
        encodeURIComponent(l.lat) + '/' + encodeURIComponent(l.lng) + '">Ver en mapa</a></span>');
    }
    return '<article class="nb-place cat-' + esc(cat.id) + '">' +
      '<div class="nb-place-icon"><i class="material-icons">' + esc(cat.icono) + '</i></div>' +
      '<div class="nb-place-body">' +
        '<div class="nb-place-top"><h6>' + esc(l.nombre) + '</h6><code class="nb-id">' + esc(l.id) + '</code></div>' +
        '<div class="nb-place-cat">' + esc(cat.nombre) + '</div>' +
        (meta.length ? '<div class="nb-place-meta">' + meta.join('') + '</div>' : '') +
      '</div>' +
    '</article>';
  }

  function renderDetalle() {
    var box = $('detail');
    var b = state.barrio;

    if (!b) {
      box.innerHTML = '<div class="nb-empty"><i class="material-icons">place</i>' +
        '<p>' + (state.comuna.barrios.length ? 'Selecciona un barrio para ver sus lugares de interés.' :
          'Esta comuna todavía no tiene barrios cargados.') + '</p></div>' +
        renderDemografia(state.comuna.demografia, areaComuna(state.comuna));
      return;
    }

    var lugares = b.lugares || [];
    var counts = {};
    lugares.forEach(function (l) { counts[l.categoria] = (counts[l.categoria] || 0) + 1; });

    var chips = '<button type="button" class="nb-chip' + (state.categoria === 'todas' ? ' active' : '') +
      '" data-cat="todas">Todas <span>' + lugares.length + '</span></button>' +
      state.data.categorias.map(function (c) {
        var n = counts[c.id] || 0;
        return '<button type="button" class="nb-chip' + (state.categoria === c.id ? ' active' : '') +
          (n ? '' : ' zero') + '" data-cat="' + esc(c.id) + '"><i class="material-icons">' + esc(c.icono) + '</i>' +
          esc(c.nombre) + ' <span>' + n + '</span></button>';
      }).join('');

    var visibles = lugares.filter(function (l) {
      return state.categoria === 'todas' || l.categoria === state.categoria;
    });

    var body;
    if (!lugares.length) {
      body = '<div class="nb-empty"><i class="material-icons">add_location_alt</i>' +
        '<p>Aún no hay lugares registrados en este ' + (b.tipo === 'sector' ? 'sector' : 'barrio') + '.</p></div>';
    } else if (!visibles.length) {
      body = '<div class="nb-empty small"><p>No hay lugares de esta categoría en este ' + (b.tipo === 'sector' ? 'sector' : 'barrio') + '.</p></div>';
    } else {
      body = '<div class="nb-places">' + visibles.map(renderLugar).join('') + '</div>';
    }

    box.innerHTML =
      '<div class="nb-detail-head' + (b.tipo === 'sector' ? ' is-sector' : '') + '">' +
        '<div><h4>' + esc(b.nombre) + '</h4><code class="nb-id">' + esc(b.id) + '</code>' +
          (b.codigo ? ' <span class="nb-codigo">Código oficial ' + esc(b.codigo) + '</span>' : '') +
          (b.tipo === 'sector' ? ' <small class="nb-tag">Sector</small>' : '') + '</div>' +
        '<span class="nb-stat"><i class="material-icons">place</i>' + plural(lugares.length, 'lugar', 'lugares') + '</span>' +
      '</div>' +
      '<div class="nb-facts">' +
        (b.area_m2 ? '<span class="nb-fact"><i class="material-icons">square_foot</i>' + hectareas(b.area_m2) + '</span>' : '') +
        (b.plano_oficial ? '<a class="nb-fact nb-plano" target="_blank" rel="noopener" href="' + esc(b.plano_oficial) + '">' +
          '<i class="material-icons">picture_as_pdf</i>Ver plano oficial</a>' : '') +
      '</div>' +
      renderDemografia(b.demografia, b.area_m2) +
      '<h5 class="dm-title"><i class="material-icons">place</i>Lugares de interés</h5>' +
      '<div class="nb-chips">' + chips + '</div>' +
      body;
  }

  function render() {
    renderHeader();
    renderBarrios();
    renderDetalle();
    if (window.BarriosMap) window.BarriosMap.update(state.comuna, state.barrio);
    updateUrl();
  }

  /* ---------- Acciones ---------- */

  function selectComuna(numero) {
    var c = state.data.comunas.filter(function (x) { return x.numero === numero; })[0] || state.data.comunas[0];
    state.comuna = c;
    state.barrio = null;
    state.categoria = 'todas';
    state.filtro = '';
    $('barrio-search').value = '';
    renderSelect();
  }

  function selectBarrio(id) {
    state.barrio = state.comuna.barrios.filter(function (b) { return b.id === id; })[0] || null;
    state.categoria = 'todas';
  }

  function bind() {
    $('comuna-select').addEventListener('change', function () {
      selectComuna(parseInt(this.value, 10));
      render();
    });

    $('barrio-search').addEventListener('input', function () {
      state.filtro = this.value;
      renderBarrios();
    });

    $('barrio-list').addEventListener('click', function (e) {
      var btn = e.target.closest('.nb-barrio');
      if (!btn) return;
      selectBarrio(btn.getAttribute('data-id'));
      render();
      if (window.innerWidth < 601) $('detail').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    $('detail').addEventListener('click', function (e) {
      var chip = e.target.closest('.nb-chip');
      if (!chip) return;
      state.categoria = chip.getAttribute('data-cat');
      renderDetalle();
    });
  }

  function showError(msg) {
    var box = $('error-box');
    box.innerHTML = msg;
    box.classList.remove('hide');
    $('comuna-title').textContent = 'No se pudieron cargar los datos';
  }

  function init() {
    fetch(DATA_URL)
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (data) {
        state.data = data;
        var params = getParams();
        selectComuna(parseInt(params.comuna, 10) || 17);
        if (params.barrio) selectBarrio(params.barrio);
        bind();
        if (window.BarriosMap) {
          window.BarriosMap.init('barrios-map', function (id) {
            selectBarrio(id);
            render();
          });
        }
        render();
      })
      .catch(function (err) {
        showError('No se pudo leer <code>' + DATA_URL + '</code> (' + esc(err.message) + '). ' +
          'Si abriste el archivo directamente desde el disco, sirve la carpeta con un servidor local, ' +
          'por ejemplo <code>python3 -m http.server</code>, y abre <code>http://localhost:8000</code>.');
      });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
