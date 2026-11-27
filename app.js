/* Registro de actividad de residentes — interfaz (se publica en GitHub Pages). */
(function () {
  'use strict';

  var API_URL = (window.CONFIG && window.CONFIG.API_URL || '').trim();
  var MODO_DEMO = !API_URL;
  var CLAVE_SESION = 'rr-sesion';

  var PART = { realizada: 'Realizada', informada: 'Informada', ambas: 'Realizada e informada' };
  var MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  var MESES_L = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

  var estado = {
    cred: null,       // { usuario, pin }
    sesion: null,     // { rol, residente? }
    datos: null,      // { catalogo, residentes, registros, mesInicioCurso }
    pestana: 'resumen',
    filtros: { curso: null, residente: 'todos', agrupar: 'mes' },
    filtroReg: { residente: 'todos', mes: '' },
    ultimoArea: null
  };

  var $app = document.getElementById('app');
  var $usuario = document.getElementById('usuario');

  /* =================== Comunicación con el servidor =================== */

  function api(accion, datos) {
    var cuerpo = { accion: accion, usuario: estado.cred && estado.cred.usuario, pin: estado.cred && estado.cred.pin, datos: datos || {} };
    if (MODO_DEMO) return Promise.resolve().then(function () { return Demo.peticion(cuerpo); }).then(comprobar);
    return fetch(API_URL, {
      method: 'POST',
      // text/plain evita la comprobación previa (CORS) que Apps Script no admite.
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(cuerpo),
      redirect: 'follow'
    }).then(function (r) {
      if (!r.ok) throw new Error('El servidor no responde (' + r.status + ').');
      return r.json();
    }, function () {
      throw new Error('Sin conexión con el servidor. Revisa tu internet e inténtalo de nuevo.');
    }).then(comprobar);
  }
  function comprobar(res) {
    if (!res || !res.ok) throw new Error((res && res.error) || 'Algo ha fallado.');
    return res;
  }

  /* =================== Fechas y cursos =================== */

  function hoyTxt() { return fechaTxt(new Date()); }
  function fechaTxt(d) { return d.getFullYear() + '-' + dos(d.getMonth() + 1) + '-' + dos(d.getDate()); }
  function dos(n) { return (n < 10 ? '0' : '') + n; }
  function aFecha(t) { var p = t.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function mesInicio() { return (estado.datos && estado.datos.mesInicioCurso) || 6; }
  function cursoDe(t) { var a = +t.slice(0, 4), m = +t.slice(5, 7); return m >= mesInicio() ? a : a - 1; }
  function nombreCurso(c) { return c + '–' + String(c + 1).slice(2); }
  function nivelEnCurso(r, curso) { return curso - r.anio_inicio + 1; }
  function nivelTxt(n) { return n < 1 ? 'Aún no empieza' : n > 4 ? 'Finalizado' : 'R' + n; }
  function lunes(t) { var d = aFecha(t); var dia = (d.getDay() + 6) % 7; d.setDate(d.getDate() - dia); return fechaTxt(d); }
  function sumarDias(t, n) { var d = aFecha(t); d.setDate(d.getDate() + n); return fechaTxt(d); }
  function fechaCorta(t) { var d = aFecha(t); return d.getDate() + ' ' + MESES[d.getMonth()]; }
  function fechaLarga(t) { var d = aFecha(t); return d.getDate() + ' ' + MESES[d.getMonth()] + ' ' + d.getFullYear(); }

  /* =================== Cálculos =================== */

  function cuenta(registros) {
    var c = { total: 0, realizadas: 0, informadas: 0 };
    registros.forEach(function (r) {
      var n = Number(r.cantidad) || 1;
      c.total += n;
      if (r.participacion !== 'informada') c.realizadas += n;
      if (r.participacion !== 'realizada') c.informadas += n;
    });
    return c;
  }
  function enRango(regs, desde, hasta) { return regs.filter(function (r) { return r.fecha >= desde && r.fecha <= hasta; }); }
  function deCurso(regs, curso) { return regs.filter(function (r) { return cursoDe(r.fecha) === curso; }); }
  function rangoSemana() { var l = lunes(hoyTxt()); return [l, sumarDias(l, 6)]; }
  function rangoMes() { var h = hoyTxt(); return [h.slice(0, 8) + '01', h.slice(0, 8) + '31']; }

  function porPrueba(regs) {
    var mapa = {};
    regs.forEach(function (r) {
      var k = r.area + '\u0000' + r.prueba;
      (mapa[k] = mapa[k] || { area: r.area, prueba: r.prueba, regs: [] }).regs.push(r);
    });
    return Object.keys(mapa).map(function (k) { var x = mapa[k]; x.c = cuenta(x.regs); return x; })
      .sort(function (a, b) { return a.area.localeCompare(b.area, 'es') || b.c.total - a.c.total; });
  }

  function series(regs, curso, agrupar) {
    var inicio = curso + '-' + dos(mesInicio()) + '-01';
    var fin = sumarDias((curso + 1) + '-' + dos(mesInicio()) + '-01', -1);
    var hoy = hoyTxt();
    var tope = hoy < fin ? hoy : fin;
    var cubos = [];
    if (agrupar === 'mes') {
      for (var i = 0; i < 12; i++) {
        var m = (mesInicio() - 1 + i) % 12, a = curso + (mesInicio() - 1 + i >= 12 ? 1 : 0);
        var desde = a + '-' + dos(m + 1) + '-01';
        if (desde > tope) break;
        cubos.push({ desde: desde, hasta: a + '-' + dos(m + 1) + '-31', eje: MESES[m], tit: MESES_L[m] + ' ' + a });
      }
    } else {
      for (var s = lunes(inicio); s <= tope; s = sumarDias(s, 7)) {
        cubos.push({ desde: s, hasta: sumarDias(s, 6), eje: fechaCorta(s), tit: 'Semana del ' + fechaLarga(s) });
      }
    }
    cubos.forEach(function (c) { c.c = cuenta(enRango(regs, c.desde, c.hasta)); });
    return cubos;
  }

  /* =================== Utilidades de interfaz =================== */

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function avisar(txt, error) {
    var el = document.getElementById('aviso');
    el.textContent = txt; el.className = 'aviso' + (error ? ' error' : ''); el.hidden = false;
    clearTimeout(avisar.t); avisar.t = setTimeout(function () { el.hidden = true; }, error ? 5000 : 2600);
  }
  function cargando(txt) { $app.innerHTML = '<p class="cargando">' + esc(txt || 'Cargando…') + '</p>'; }
  function residentePorId(id) { return (estado.datos.residentes || []).filter(function (r) { return r.id === id; })[0]; }
  function cifra(valor, etiqueta, detalle) {
    return '<div class="cifra"><span>' + esc(etiqueta) + '</span><b>' + valor + '</b>' + (detalle ? '<small>' + esc(detalle) + '</small>' : '') + '</div>';
  }
  function detalleRI(c) { return c.realizadas + ' realizadas · ' + c.informadas + ' informadas'; }
  function bloqueDemo() {
    return MODO_DEMO ? '<p class="demo"><b>Modo demo.</b> Los datos son inventados y solo se guardan en este navegador. Cuando conectes tu hoja de Google, desaparecerá este aviso.</p>' : '';
  }

  /* =================== Sesión =================== */

  function guardarSesion() { try { localStorage.setItem(CLAVE_SESION, JSON.stringify(estado.cred)); } catch (e) {} }
  function leerSesion() { try { return JSON.parse(localStorage.getItem(CLAVE_SESION) || 'null'); } catch (e) { return null; } }
  function salir() {
    try { localStorage.removeItem(CLAVE_SESION); } catch (e) {}
    estado.cred = estado.sesion = estado.datos = null;
    pintarAcceso();
  }

  function iniciar() {
    var cred = leerSesion();
    if (!cred) return pintarAcceso();
    estado.cred = cred;
    cargando();
    recargar().catch(function (e) { avisar(e.message, true); salir(); });
  }

  function recargar() {
    return api('cargar').then(function (res) {
      estado.sesion = res.sesion;
      estado.datos = res.datos;
      if (estado.filtros.curso == null) estado.filtros.curso = cursoDe(hoyTxt());
      pintar();
    });
  }

  function pintar() {
    var s = estado.sesion;
    var nombre = s.rol === 'tutora' ? 'Tutora' : s.residente.alias;
    $usuario.innerHTML = '<span>' + esc(nombre) + '</span><button class="btn enlace" id="salir">Salir</button>';
    document.getElementById('salir').onclick = salir;
    if (s.rol === 'tutora') pintarTutora(); else pintarResidente();
  }

  /* =================== Pantalla de acceso =================== */

  function pintarAcceso() {
    $usuario.innerHTML = '';
    $app.innerHTML =
      '<div class="acceso"><form class="tarjeta" id="f-acceso" novalidate>' +
      '<div><h1>Entrar</h1><p class="sub">Registro de actividad de los residentes de Neurofisiología.</p></div>' +
      (MODO_DEMO ? '<p class="demo"><b>Modo demo.</b> Prueba con usuario <b>tutora</b> y PIN <b>0000</b>, o con <b>Res-A</b> y PIN <b>1111</b> (también Res-B 2222, Res-C 3333, Res-D 4444).</p>' : '') +
      '<label>Usuario<input name="usuario" autocomplete="username" autocapitalize="none" spellcheck="false" required></label>' +
      '<label>PIN<input name="pin" type="password" inputmode="numeric" autocomplete="current-password" required></label>' +
      '<button class="btn ancho" type="submit">Entrar</button>' +
      '<p class="mini">Si no recuerdas tu PIN, pídeselo a tu tutora.</p>' +
      '</form></div>';
    var f = document.getElementById('f-acceso');
    f.usuario.focus();
    f.onsubmit = function (ev) {
      ev.preventDefault();
      var boton = f.querySelector('button');
      boton.disabled = true; boton.textContent = 'Entrando…';
      estado.cred = { usuario: f.usuario.value.trim(), pin: f.pin.value.trim() };
      recargar().then(guardarSesion).catch(function (e) {
        estado.cred = null; avisar(e.message, true);
        boton.disabled = false; boton.textContent = 'Entrar';
      });
    };
  }

  /* =================== Vista del residente =================== */

  function pintarResidente() {
    var r = estado.sesion.residente;
    var regs = estado.datos.registros.slice().sort(function (a, b) { return b.fecha.localeCompare(a.fecha); });
    var curso = cursoDe(hoyTxt());
    var nivel = nivelEnCurso(r, curso);
    var sem = rangoSemana(), mes = rangoMes();
    var cs = cuenta(enRango(regs, sem[0], sem[1])), cm = cuenta(enRango(regs, mes[0], mes[1])), cc = cuenta(deCurso(regs, curso));

    $app.innerHTML =
      bloqueDemo() +
      '<div class="cabecera"><div><h1>Hola, ' + esc(r.alias) + '</h1><p class="sub">' + nivelTxt(nivel) + ' · curso ' + nombreCurso(curso) + '</p></div></div>' +
      formularioRegistro(nivel) +
      '<section class="tarjeta"><h2>Tu actividad</h2><div class="cifras">' +
        cifra(cs.total, 'Esta semana', detalleRI(cs)) + cifra(cm.total, 'Este mes', detalleRI(cm)) + cifra(cc.total, 'Este curso', detalleRI(cc)) +
      '</div></section>' +
      '<section class="tarjeta"><h2>Últimos registros</h2>' + listaRegistros(regs.slice(0, 10), false) +
      (regs.length > 10 ? '<p class="mini">Se muestran los 10 más recientes de ' + regs.length + '. La tutora ve el historial completo.</p>' : '') + '</section>';
    activarFormulario();
    activarBorrado();
  }

  function formularioRegistro(nivel) {
    var cat = estado.datos.catalogo;
    var areas = [];
    cat.forEach(function (c) { if (areas.indexOf(c.area) < 0) areas.push(c.area); });
    var propias = areas.filter(function (a) { return cat.some(function (c) { return c.area === a && c.nivel === nivel; }); });
    var otras = areas.filter(function (a) { return propias.indexOf(a) < 0; });
    var elegida = estado.ultimoArea && areas.indexOf(estado.ultimoArea) >= 0 ? estado.ultimoArea : (propias[0] || areas[0]);
    function opciones(lista) { return lista.map(function (a) { return '<option' + (a === elegida ? ' selected' : '') + '>' + esc(a) + '</option>'; }).join(''); }
    var sel = propias.length
      ? '<optgroup label="Tu rotación (' + nivelTxt(nivel) + ')">' + opciones(propias) + '</optgroup>' + (otras.length ? '<optgroup label="Otras áreas">' + opciones(otras) + '</optgroup>' : '')
      : opciones(areas);

    return '<form class="tarjeta" id="f-registro" novalidate>' +
      '<h2>Registrar prueba</h2>' +
      '<div class="fila">' +
        '<label>Fecha<input type="date" name="fecha" value="' + hoyTxt() + '" max="' + hoyTxt() + '" required></label>' +
        '<label>Área<select name="area">' + sel + '</select></label>' +
      '</div>' +
      '<label>Prueba<select name="prueba"></select></label>' +
      '<fieldset style="border:0;margin:0;padding:0;display:grid;gap:6px"><legend class="sr">Participación</legend>' +
        '<span style="font-size:.85rem;font-weight:600;color:var(--texto-2)">¿Qué hiciste?</span>' +
        '<div class="segmentos">' +
          '<input type="radio" name="participacion" id="p1" value="realizada" checked><label for="p1">La realicé</label>' +
          '<input type="radio" name="participacion" id="p2" value="informada"><label for="p2">La informé</label>' +
          '<input type="radio" name="participacion" id="p3" value="ambas"><label for="p3">Ambas</label>' +
        '</div></fieldset>' +
      '<div class="fila">' +
        '<label>Cantidad<div class="contador"><button type="button" data-paso="-1" aria-label="Una menos">−</button><input name="cantidad" type="number" inputmode="numeric" min="1" max="50" value="1"><button type="button" data-paso="1" aria-label="Una más">+</button></div></label>' +
        '<label>Nota (opcional)<input name="nota" maxlength="200" placeholder="Ej.: urgente, supervisada…"><span class="ayuda">Nunca escribas datos del paciente.</span></label>' +
      '</div>' +
      '<button class="btn ancho" type="submit">Guardar</button>' +
    '</form>';
  }

  function activarFormulario() {
    var f = document.getElementById('f-registro');
    if (!f) return;
    function rellenarPruebas() {
      var pr = estado.datos.catalogo.filter(function (c) { return c.area === f.area.value; });
      f.prueba.innerHTML = pr.map(function (c) { return '<option>' + esc(c.prueba) + '</option>'; }).join('');
    }
    f.area.onchange = function () { estado.ultimoArea = f.area.value; rellenarPruebas(); };
    rellenarPruebas();
    f.querySelectorAll('[data-paso]').forEach(function (b) {
      b.onclick = function () { var v = (parseInt(f.cantidad.value, 10) || 1) + Number(b.dataset.paso); f.cantidad.value = Math.max(1, Math.min(50, v)); };
    });
    f.onsubmit = function (ev) {
      ev.preventDefault();
      if (!f.fecha.value) return avisar('Indica la fecha.', true);
      if (f.fecha.value > hoyTxt()) return avisar('La fecha no puede ser futura.', true);
      var boton = f.querySelector('button[type=submit]');
      boton.disabled = true; boton.textContent = 'Guardando…';
      var datos = {
        fecha: f.fecha.value, area: f.area.value, prueba: f.prueba.value,
        participacion: f.querySelector('input[name=participacion]:checked').value,
        cantidad: f.cantidad.value, nota: f.nota.value.trim()
      };
      estado.ultimoArea = datos.area;
      api('anadirRegistro', datos).then(function (res) {
        estado.datos.registros.push(res.registro);
        avisar('Guardado: ' + res.registro.cantidad + ' × ' + res.registro.prueba);
        pintar();
      }).catch(function (e) {
        avisar(e.message, true); boton.disabled = false; boton.textContent = 'Guardar';
      });
    };
  }

  function listaRegistros(regs, conResidente) {
    if (!regs.length) return '<p class="vacio">Todavía no hay registros.</p>';
    return '<ul class="lista">' + regs.map(function (r) {
      var res = conResidente ? residentePorId(r.residente_id) : null;
      return '<li><div><div class="t">' + (r.cantidad > 1 ? r.cantidad + ' × ' : '') + esc(r.prueba) + '</div>' +
        '<div class="m">' + fechaLarga(r.fecha) + ' · ' + esc(r.area) + ' · ' + PART[r.participacion] +
        (res ? ' · <b>' + esc(res.alias) + '</b> (R' + r.nivel + ')' : '') +
        (r.nota ? ' · <i>' + esc(r.nota) + '</i>' : '') + '</div></div>' +
        '<button class="btn peligro peq" data-borrar="' + esc(r.id) + '" aria-label="Borrar registro">Borrar</button></li>';
    }).join('') + '</ul>';
  }

  function activarBorrado() {
    $app.querySelectorAll('[data-borrar]').forEach(function (b) {
      b.onclick = function () {
        if (!confirm('¿Borrar este registro? No se puede deshacer.')) return;
        b.disabled = true;
        api('borrarRegistro', { id: b.dataset.borrar }).then(function () {
          estado.datos.registros = estado.datos.registros.filter(function (r) { return r.id !== b.dataset.borrar; });
          avisar('Registro borrado'); pintar();
        }).catch(function (e) { avisar(e.message, true); b.disabled = false; });
      };
    });
  }

  /* =================== Vista de la tutora =================== */

  function pintarTutora() {
    var tabs = [['resumen', 'Resumen'], ['registros', 'Registros'], ['residentes', 'Residentes']];
    $app.innerHTML = bloqueDemo() +
      '<div class="pestanas" role="tablist">' + tabs.map(function (t) {
        return '<button role="tab" data-tab="' + t[0] + '" aria-selected="' + (estado.pestana === t[0]) + '">' + t[1] + '</button>';
      }).join('') + '</div><div id="panel" style="display:grid;gap:20px"></div>';
    $app.querySelectorAll('[data-tab]').forEach(function (b) {
      b.onclick = function () { estado.pestana = b.dataset.tab; pintarTutora(); };
    });
    var panel = document.getElementById('panel');
    if (estado.pestana === 'resumen') pintarResumen(panel);
    else if (estado.pestana === 'registros') pintarRegistrosTutora(panel);
    else pintarResidentes(panel);
  }

  function cursosDisponibles() {
    var set = {}; set[cursoDe(hoyTxt())] = 1;
    estado.datos.registros.forEach(function (r) { set[cursoDe(r.fecha)] = 1; });
    return Object.keys(set).map(Number).sort(function (a, b) { return b - a; });
  }

  function residentesDelCurso(curso) {
    var ids = {};
    deCurso(estado.datos.registros, curso).forEach(function (r) { ids[r.residente_id] = 1; });
    return estado.datos.residentes.filter(function (r) {
      var n = nivelEnCurso(r, curso);
      return (n >= 1 && n <= 4) || ids[r.id];
    }).sort(function (a, b) { return b.anio_inicio - a.anio_inicio || a.alias.localeCompare(b.alias, 'es'); });
  }

  function pintarResumen(panel) {
    var f = estado.filtros;
    var cursos = cursosDisponibles();
    if (cursos.indexOf(f.curso) < 0) f.curso = cursos[0];
    var resCurso = residentesDelCurso(f.curso);
    if (f.residente !== 'todos' && !resCurso.some(function (r) { return r.id === f.residente; })) f.residente = 'todos';

    var regsCurso = deCurso(estado.datos.registros, f.curso);
    var regsSel = f.residente === 'todos' ? regsCurso : regsCurso.filter(function (r) { return r.residente_id === f.residente; });
    var esActual = f.curso === cursoDe(hoyTxt());
    var sem = rangoSemana(), mes = rangoMes();

    var filas = resCurso.map(function (r) {
      var rr = regsCurso.filter(function (x) { return x.residente_id === r.id; });
      var cs = cuenta(enRango(rr, sem[0], sem[1])), cm = cuenta(enRango(rr, mes[0], mes[1])), cc = cuenta(rr);
      return '<tr><td><b>' + esc(r.alias) + '</b></td><td><span class="etiqueta">' + nivelTxt(nivelEnCurso(r, f.curso)) + '</span></td>' +
        (esActual ? '<td class="n">' + cs.total + '</td><td class="n">' + cm.total + '</td>' : '') +
        '<td class="n"><b>' + cc.total + '</b></td><td class="n ocultar-movil">' + cc.realizadas + '</td><td class="n ocultar-movil">' + cc.informadas + '</td></tr>';
    }).join('');

    var cSel = cuenta(regsSel);
    var titSel = f.residente === 'todos' ? 'Todos los residentes' : esc(residentePorId(f.residente).alias);

    panel.innerHTML =
      '<div class="fila" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))">' +
        '<label>Curso<select id="fc">' + cursos.map(function (c) { return '<option value="' + c + '"' + (c === f.curso ? ' selected' : '') + '>' + nombreCurso(c) + '</option>'; }).join('') + '</select></label>' +
        '<label>Residente<select id="fr"><option value="todos">Todos</option>' + resCurso.map(function (r) {
          return '<option value="' + esc(r.id) + '"' + (r.id === f.residente ? ' selected' : '') + '>' + esc(r.alias) + ' (' + nivelTxt(nivelEnCurso(r, f.curso)) + ')</option>';
        }).join('') + '</select></label>' +
      '</div>' +

      '<section class="tarjeta"><div class="cabecera"><h2>Por residente</h2><span class="mini">Pruebas registradas · curso ' + nombreCurso(f.curso) + '</span></div>' +
      (resCurso.length ? '<div class="tabla-env"><table><thead><tr><th>Residente</th><th>Año</th>' +
        (esActual ? '<th class="n">Semana</th><th class="n">Mes</th>' : '') +
        '<th class="n">Curso</th><th class="n ocultar-movil">Realiz.</th><th class="n ocultar-movil">Inform.</th></tr></thead><tbody>' + filas + '</tbody></table></div>'
        : '<p class="vacio">No hay residentes en este curso. Añádelos en la pestaña Residentes.</p>') +
      '</section>' +

      '<section class="tarjeta"><div class="cabecera"><div><h2>Evolución</h2><p class="sub">' + titSel + ' · ' + cSel.total + ' pruebas en el curso</p></div>' +
        '<div class="segmentos" style="min-width:200px"><input type="radio" name="ag" id="ag-s" value="semana"' + (f.agrupar === 'semana' ? ' checked' : '') + '><label for="ag-s">Semanas</label>' +
        '<input type="radio" name="ag" id="ag-m" value="mes"' + (f.agrupar === 'mes' ? ' checked' : '') + '><label for="ag-m">Meses</label></div></div>' +
        grafico(series(regsSel, f.curso, f.agrupar)) +
      '</section>' +

      '<section class="tarjeta"><div class="cabecera"><div><h2>Por tipo de prueba</h2><p class="sub">' + titSel + ' · curso ' + nombreCurso(f.curso) + '</p></div>' +
        '<button class="btn sec peq" id="csv">Descargar CSV</button></div>' + tablaPruebas(regsSel) + '</section>';

    document.getElementById('fc').onchange = function (e) { f.curso = Number(e.target.value); pintarTutora(); };
    document.getElementById('fr').onchange = function (e) { f.residente = e.target.value; pintarTutora(); };
    panel.querySelectorAll('input[name=ag]').forEach(function (i) { i.onchange = function () { f.agrupar = i.value; pintarTutora(); }; });
    document.getElementById('csv').onclick = function () { descargarCSV(regsSel, 'actividad-' + nombreCurso(f.curso) + (f.residente === 'todos' ? '' : '-' + residentePorId(f.residente).alias)); };
    activarGrafico(panel);
  }

  function grafico(cubos) {
    if (!cubos.length) return '<p class="vacio">Este curso aún no ha empezado.</p>';
    var max = Math.max.apply(null, cubos.map(function (c) { return c.c.total; }));
    var escala = max <= 4 ? 4 : max <= 10 ? 10 : Math.ceil(max / 10) * 10;
    var paso = cubos.length > 26 ? 4 : cubos.length > 14 ? 2 : 1;
    var cols = cubos.map(function (c, i) {
      var h = c.c.total / escala * 100;
      var tip = c.tit + ': ' + c.c.total + ' pruebas (' + c.c.realizadas + ' realizadas, ' + c.c.informadas + ' informadas)';
      return '<div class="col' + (c.c.total ? '' : ' cero') + '" tabindex="0" data-tip="' + esc(tip) + '" aria-label="' + esc(tip) + '"><i style="height:' + h + '%"></i></div>';
    }).join('');
    var eje = cubos.map(function (c, i) { return '<span>' + (i % paso === 0 ? esc(c.eje) : '') + '</span>'; }).join('');
    return '<div class="grafico">' +
      '<div class="rejilla" style="top:18px"><span>' + escala + '</span></div>' +
      '<div class="rejilla" style="top:' + (18 + 162 / 2) + 'px"><span>' + (escala / 2) + '</span></div>' +
      '<div class="barras">' + cols + '</div><div class="ejex">' + eje + '</div></div>';
  }

  function activarGrafico(panel) {
    var g = panel.querySelector('.grafico');
    if (!g) return;
    var tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true; g.appendChild(tip);
    function mostrar(col) {
      tip.textContent = col.dataset.tip; tip.hidden = false;
      var rg = g.getBoundingClientRect(), rc = col.getBoundingClientRect(), barra = col.firstChild.getBoundingClientRect();
      var x = rc.left - rg.left + rc.width / 2;
      var ancho = tip.offsetWidth;
      x = Math.max(ancho / 2, Math.min(rg.width - ancho / 2, x));
      tip.style.left = x + 'px';
      tip.style.top = Math.min(barra.top - rg.top, 150) + 'px';
    }
    g.querySelectorAll('.col').forEach(function (c) {
      c.onmouseenter = c.onfocus = function () { mostrar(c); };
      c.onclick = function () { mostrar(c); };
      c.onmouseleave = c.onblur = function () { tip.hidden = true; };
    });
  }

  function tablaPruebas(regs) {
    var filas = porPrueba(regs);
    if (!filas.length) return '<p class="vacio">Sin registros en este periodo.</p>';
    var html = '', area = null;
    filas.forEach(function (x) {
      if (x.area !== area) {
        area = x.area;
        var ca = cuenta(regs.filter(function (r) { return r.area === area; }));
        html += '<tr class="grupo"><td>' + esc(area) + '</td><td class="n">' + ca.realizadas + '</td><td class="n">' + ca.informadas + '</td><td class="n">' + ca.total + '</td></tr>';
      }
      html += '<tr><td>' + esc(x.prueba) + '</td><td class="n">' + x.c.realizadas + '</td><td class="n">' + x.c.informadas + '</td><td class="n"><b>' + x.c.total + '</b></td></tr>';
    });
    var t = cuenta(regs);
    return '<div class="tabla-env"><table><thead><tr><th>Prueba</th><th class="n">Realiz.</th><th class="n">Inform.</th><th class="n">Total</th></tr></thead><tbody>' + html +
      '</tbody><tfoot><tr><td>Total</td><td class="n">' + t.realizadas + '</td><td class="n">' + t.informadas + '</td><td class="n">' + t.total + '</td></tr></tfoot></table></div>' +
      '<p class="mini">«Total» cuenta cada prueba una vez. Si se realizó e informó, suma en ambas columnas.</p>';
  }

  function descargarCSV(regs, nombre) {
    var cab = ['fecha', 'residente', 'año_residencia', 'area', 'prueba', 'participacion', 'cantidad', 'nota'];
    var lineas = [cab.join(';')].concat(regs.slice().sort(function (a, b) { return a.fecha.localeCompare(b.fecha); }).map(function (r) {
      var res = residentePorId(r.residente_id);
      return [r.fecha, res ? res.alias : r.residente_id, 'R' + r.nivel, r.area, r.prueba, PART[r.participacion], r.cantidad, r.nota]
        .map(function (v) { v = String(v == null ? '' : v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(';');
    }));
    var blob = new Blob(['﻿' + lineas.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre.replace(/\s+/g, '-') + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  function pintarRegistrosTutora(panel) {
    var f = estado.filtroReg;
    var regs = estado.datos.registros.slice().sort(function (a, b) { return b.fecha.localeCompare(a.fecha); });
    var meses = []; regs.forEach(function (r) { var m = r.fecha.slice(0, 7); if (meses.indexOf(m) < 0) meses.push(m); });
    var filtrados = regs.filter(function (r) {
      return (f.residente === 'todos' || r.residente_id === f.residente) && (!f.mes || r.fecha.slice(0, 7) === f.mes);
    });
    var mostrados = filtrados.slice(0, 200);
    panel.innerHTML =
      '<div class="fila">' +
        '<label>Residente<select id="rr"><option value="todos">Todos</option>' + estado.datos.residentes.map(function (r) {
          return '<option value="' + esc(r.id) + '"' + (r.id === f.residente ? ' selected' : '') + '>' + esc(r.alias) + '</option>'; }).join('') + '</select></label>' +
        '<label>Mes<select id="rm"><option value="">Todos</option>' + meses.map(function (m) {
          return '<option value="' + m + '"' + (m === f.mes ? ' selected' : '') + '>' + MESES_L[+m.slice(5) - 1] + ' ' + m.slice(0, 4) + '</option>'; }).join('') + '</select></label>' +
      '</div>' +
      '<section class="tarjeta"><div class="cabecera"><h2>' + filtrados.length + ' registros</h2><span class="mini">' + cuenta(filtrados).total + ' pruebas</span></div>' +
      listaRegistros(mostrados, true) +
      (filtrados.length > 200 ? '<p class="mini">Se muestran 200. Filtra por mes o descarga el CSV desde Resumen para verlos todos.</p>' : '') + '</section>';
    document.getElementById('rr').onchange = function (e) { f.residente = e.target.value; pintarTutora(); };
    document.getElementById('rm').onchange = function (e) { f.mes = e.target.value; pintarTutora(); };
    activarBorrado();
  }

  function pintarResidentes(panel) {
    var curso = cursoDe(hoyTxt());
    var lista = estado.datos.residentes.slice().sort(function (a, b) { return b.anio_inicio - a.anio_inicio || a.alias.localeCompare(b.alias, 'es'); });
    var anioPorDefecto = curso;
    panel.innerHTML =
      '<section class="tarjeta"><div><h2>Residentes</h2><p class="sub">El año de residencia se calcula solo: cada ' + MESES_L[mesInicio() - 1] + ' todos suben un año, y al terminar R4 pasan a «Finalizado». Sus registros se conservan con el año que tenían en ese momento.</p></div>' +
      (lista.length ? '<div class="tabla-env"><table><thead><tr><th>Alias</th><th>Inicio</th><th>Ahora</th><th></th></tr></thead><tbody>' +
        lista.map(function (r) {
          var n = nivelEnCurso(r, curso);
          return '<tr><td><b>' + esc(r.alias) + '</b>' + (r.activo ? '' : ' <span class="etiqueta gris">Sin acceso</span>') + '</td>' +
            '<td>' + nombreCurso(r.anio_inicio) + '</td><td><span class="etiqueta' + (n >= 1 && n <= 4 ? '' : ' gris') + '">' + nivelTxt(n) + '</span></td>' +
            '<td class="n"><button class="btn enlace" data-editar="' + esc(r.id) + '">Editar</button></td></tr>';
        }).join('') + '</tbody></table></div>' : '<p class="vacio">Aún no hay residentes.</p>') +
      '</section>' +
      '<form class="tarjeta" id="f-res" novalidate><div><h2 id="f-res-tit">Añadir residente</h2>' +
        '<p class="sub">Usa un alias o iniciales, no el nombre completo. El residente entrará con este alias y su PIN.</p></div>' +
        '<input type="hidden" name="id">' +
        '<div class="fila">' +
          '<label>Alias<input name="alias" maxlength="30" placeholder="Ej.: R-AMG" autocapitalize="none" required></label>' +
          '<label>Empezó la residencia en<select name="anio_inicio">' + opcionesAnio(anioPorDefecto) + '</select><span class="ayuda">Curso en el que fue R1</span></label>' +
          '<label>PIN<input name="pin" inputmode="numeric" maxlength="8" placeholder="4 a 8 cifras"><span class="ayuda" id="pin-ayuda">Compártelo en persona</span></label>' +
        '</div>' +
        '<label style="display:flex;align-items:center;gap:10px;font-weight:500"><input type="checkbox" name="activo" checked style="width:20px;min-height:20px"> Puede entrar a registrar</label>' +
        '<div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn" type="submit">Guardar residente</button><button class="btn sec" type="button" id="f-res-cancelar" hidden>Cancelar</button></div>' +
      '</form>' +
      '<section class="tarjeta"><h2>Tu acceso</h2><p class="sub">Entras con el usuario <b>tutora</b>. ' +
        (MODO_DEMO ? 'En el modo demo el PIN es 0000.' : 'Tu PIN se cambia en Apps Script › Configuración del proyecto › Propiedades (ADMIN_PIN). Lo explica la guía.') + '</p></section>';

    var f = document.getElementById('f-res');
    function limpiar() {
      f.reset(); f.id.value = ''; f.anio_inicio.innerHTML = opcionesAnio(anioPorDefecto);
      document.getElementById('f-res-tit').textContent = 'Añadir residente';
      document.getElementById('pin-ayuda').textContent = 'Compártelo en persona';
      document.getElementById('f-res-cancelar').hidden = true;
    }
    document.getElementById('f-res-cancelar').onclick = limpiar;
    panel.querySelectorAll('[data-editar]').forEach(function (b) {
      b.onclick = function () {
        var r = residentePorId(b.dataset.editar);
        f.id.value = r.id; f.alias.value = r.alias; f.anio_inicio.innerHTML = opcionesAnio(r.anio_inicio); f.pin.value = ''; f.activo.checked = r.activo;
        document.getElementById('f-res-tit').textContent = 'Editar ' + r.alias;
        document.getElementById('pin-ayuda').textContent = 'Déjalo vacío para no cambiarlo';
        document.getElementById('f-res-cancelar').hidden = false;
        f.scrollIntoView({ behavior: 'smooth', block: 'start' }); f.alias.focus();
      };
    });
    f.onsubmit = function (ev) {
      ev.preventDefault();
      var boton = f.querySelector('button[type=submit]'); boton.disabled = true;
      api('guardarResidente', { id: f.id.value, alias: f.alias.value.trim(), anio_inicio: f.anio_inicio.value, pin: f.pin.value.trim(), activo: f.activo.checked })
        .then(function (res) {
          var i = estado.datos.residentes.findIndex(function (r) { return r.id === res.residente.id; });
          if (i >= 0) estado.datos.residentes[i] = res.residente; else estado.datos.residentes.push(res.residente);
          avisar('Residente guardado'); pintarTutora();
        }).catch(function (e) { avisar(e.message, true); boton.disabled = false; });
    };
  }

  function opcionesAnio(sel) {
    var actual = cursoDe(hoyTxt()), html = '';
    for (var c = actual + 1; c >= actual - 6; c--) {
      html += '<option value="' + c + '"' + (c === sel ? ' selected' : '') + '>' + nombreCurso(c) + ' → hoy ' + nivelTxt(actual - c + 1) + '</option>';
    }
    return html;
  }

  /* =================== Modo demo (sin servidor) =================== */

  var Demo = (function () {
    var CLAVE = 'rr-demo-v1';
    var CAT = [
      [1, 'Neurología', 'Consulta externa'], [1, 'Neurología', 'Paciente de planta'], [1, 'Neurología', 'Interconsulta'], [1, 'Neurología', 'Guardia'],
      [1, 'Psicología', 'Entrevista / valoración'], [1, 'Psicología', 'Test neuropsicológico'],
      [1, 'Neuropediatría', 'Consulta externa'], [1, 'Neuropediatría', 'Paciente de planta'],
      [1, 'Neurofisiología', 'EEG (aprendizaje)'], [1, 'Neurofisiología', 'EMG / ENG (aprendizaje)'], [1, 'Neurofisiología', 'Potenciales evocados (aprendizaje)'],
      [2, 'EEG adulto', 'EEG basal de vigilia'], [2, 'EEG adulto', 'EEG con privación de sueño'], [2, 'EEG adulto', 'Vídeo-EEG prolongado'], [2, 'EEG adulto', 'EEG portátil / UCI'], [2, 'EEG adulto', 'Polisomnografía'],
      [2, 'EEG infantil', 'EEG neonatal'], [2, 'EEG infantil', 'EEG pediátrico de vigilia'], [2, 'EEG infantil', 'EEG pediátrico de sueño'], [2, 'EEG infantil', 'Vídeo-EEG pediátrico'],
      [3, 'Electroneurografía', 'Conducción nerviosa motora'], [3, 'Electroneurografía', 'Conducción nerviosa sensitiva'], [3, 'Electroneurografía', 'Reflejos (H, F, parpadeo)'],
      [3, 'Electromiografía', 'EMG con aguja'], [3, 'Electromiografía', 'Estimulación repetitiva'], [3, 'Electromiografía', 'EMG de fibra única'],
      [4, 'Potenciales evocados', 'PEV (visuales)'], [4, 'Potenciales evocados', 'PEATC (auditivos de tronco)'], [4, 'Potenciales evocados', 'PESS (somatosensoriales)'], [4, 'Potenciales evocados', 'PEM (motores)'],
      [4, 'Monitorización intraoperatoria', 'Cirugía de columna'], [4, 'Monitorización intraoperatoria', 'Cirugía de fosa posterior'], [4, 'Monitorización intraoperatoria', 'Cirugía supratentorial / mapeo'],
      [4, 'Monitorización intraoperatoria', 'Cirugía vascular'], [4, 'Monitorización intraoperatoria', 'Otra cirugía']
    ].map(function (c) { return { nivel: c[0], area: c[1], prueba: c[2] }; });

    function semilla() {
      var curso = cursoDe(hoyTxt());
      var res = [
        { id: 'a1', alias: 'Res-A', anio_inicio: curso, pin: '1111', activo: true },
        { id: 'b2', alias: 'Res-B', anio_inicio: curso - 1, pin: '2222', activo: true },
        { id: 'c3', alias: 'Res-C', anio_inicio: curso - 2, pin: '3333', activo: true },
        { id: 'd4', alias: 'Res-D', anio_inicio: curso - 3, pin: '4444', activo: true }
      ];
      var regs = [], n = 0, s = 7;
      function azar() { s = (s * 9301 + 49297) % 233280; return s / 233280; }
      var inicio = (curso - 1) + '-' + dos(mesInicio()) + '-01', hoy = hoyTxt();
      for (var d = inicio; d <= hoy; d = sumarDias(d, 1)) {
        var dia = aFecha(d).getDay(); if (dia === 0 || dia === 6) continue;
        res.forEach(function (r) {
          var nivel = cursoDe(d) - r.anio_inicio + 1;
          if (nivel < 1 || nivel > 4) return;
          var opciones = CAT.filter(function (c) { return c.nivel === nivel; });
          var veces = Math.floor(azar() * 3);
          for (var k = 0; k < veces; k++) {
            var c = opciones[Math.floor(azar() * opciones.length)], p = azar();
            regs.push({ id: 'd' + (n++), fecha: d, residente_id: r.id, nivel: nivel, area: c.area, prueba: c.prueba,
              participacion: p < .45 ? 'realizada' : p < .7 ? 'informada' : 'ambas', cantidad: azar() < .8 ? 1 : 2, nota: '' });
          }
        });
      }
      return { residentes: res, registros: regs, adminPin: '0000' };
    }
    function leer() { try { var d = JSON.parse(localStorage.getItem(CLAVE)); if (d) return d; } catch (e) {} var x = semilla(); escribir(x); return x; }
    function escribir(d) { try { localStorage.setItem(CLAVE, JSON.stringify(d)); } catch (e) {} }
    function pub(r) { return { id: r.id, alias: r.alias, anio_inicio: r.anio_inicio, activo: r.activo }; }

    function peticion(p) {
      var db = leer();
      var u = String(p.usuario || '').trim().toLowerCase(), pin = String(p.pin || '').trim(), sesion;
      if (!u || !pin) return { ok: false, error: 'Escribe usuario y PIN.' };
      if (u === 'tutora' && pin === db.adminPin) sesion = { rol: 'tutora' };
      else {
        var r = db.residentes.filter(function (x) { return x.alias.toLowerCase() === u && x.pin === pin && x.activo; })[0];
        if (!r) return { ok: false, error: 'Usuario o PIN incorrectos.' };
        sesion = { rol: 'residente', residente: pub(r) };
      }
      var d = p.datos || {};
      if (p.accion === 'entrar') return { ok: true, sesion: sesion };
      if (p.accion === 'cargar') {
        var resi = db.residentes.map(pub), regs = db.registros;
        if (sesion.rol !== 'tutora') { resi = resi.filter(function (x) { return x.id === sesion.residente.id; }); regs = regs.filter(function (x) { return x.residente_id === sesion.residente.id; }); }
        return { ok: true, sesion: sesion, datos: { catalogo: CAT, residentes: resi, registros: regs, mesInicioCurso: 6 } };
      }
      if (p.accion === 'anadirRegistro') {
        var rid = sesion.rol === 'tutora' ? d.residente_id : sesion.residente.id;
        var rs = db.residentes.filter(function (x) { return x.id === rid; })[0];
        if (!rs) return { ok: false, error: 'Residente no encontrado.' };
        var reg = { id: 'n' + Date.now(), fecha: d.fecha, residente_id: rid, nivel: cursoDe(d.fecha) - rs.anio_inicio + 1, area: d.area, prueba: d.prueba,
          participacion: d.participacion, cantidad: Math.max(1, Math.min(50, parseInt(d.cantidad, 10) || 1)), nota: d.nota || '' };
        db.registros.push(reg); escribir(db); return { ok: true, registro: reg };
      }
      if (p.accion === 'borrarRegistro') {
        var antes = db.registros.length;
        db.registros = db.registros.filter(function (x) { return !(x.id === d.id && (sesion.rol === 'tutora' || x.residente_id === sesion.residente.id)); });
        if (db.registros.length === antes) return { ok: false, error: 'Registro no encontrado.' };
        escribir(db); return { ok: true };
      }
      if (p.accion === 'guardarResidente') {
        if (sesion.rol !== 'tutora') return { ok: false, error: 'Solo la tutora puede hacer esto.' };
        if (!d.alias) return { ok: false, error: 'Pon un alias (sin nombre real).' };
        if (d.alias.toLowerCase() === 'tutora') return { ok: false, error: 'Ese alias está reservado.' };
        if (db.residentes.some(function (x) { return x.id !== d.id && x.alias.toLowerCase() === d.alias.toLowerCase(); })) return { ok: false, error: 'Ya existe un residente con ese alias.' };
        var ex = db.residentes.filter(function (x) { return x.id === d.id; })[0];
        if ((!ex || d.pin) && !/^\d{4,8}$/.test(d.pin)) return { ok: false, error: 'El PIN debe tener entre 4 y 8 cifras.' };
        var nuevo = { id: ex ? ex.id : 'r' + Date.now(), alias: d.alias, anio_inicio: Number(d.anio_inicio), pin: d.pin || ex.pin, activo: d.activo !== false };
        if (ex) db.residentes[db.residentes.indexOf(ex)] = nuevo; else db.residentes.push(nuevo);
        escribir(db); return { ok: true, residente: pub(nuevo) };
      }
      return { ok: false, error: 'Acción desconocida.' };
    }
    return { peticion: peticion };
  })();

  iniciar();
})();
