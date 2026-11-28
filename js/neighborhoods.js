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
          'Esta comuna todavía no tiene barrios cargados.') + '</p></div>';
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
