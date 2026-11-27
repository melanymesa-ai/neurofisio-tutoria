/* Registro de actividad de residentes — interfaz (se publica en GitHub Pages, datos en Supabase). */
(function () {
  'use strict';

  var CFG = window.CONFIG || {};
  var SUPABASE_URL = String(CFG.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  var SUPABASE_KEY = String(CFG.SUPABASE_KEY || '').trim();
  var MODO_DEMO = !SUPABASE_URL || !SUPABASE_KEY;

  var PART = { realizada: 'Realizada', informada: 'Informada', ambas: 'Realizada e informada' };
  var MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  var MESES_L = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  var MES_INICIO = 6; // junio; debe coincidir con mes_inicio_curso() en la base de datos

  var estado = {
    yo: null,         // persona con sesión iniciada
    datos: null,      // { personas, catalogo, registros }
    pestana: 'resumen',
    filtros: { curso: null, residente: 'todos', agrupar: 'mes' },
    filtroReg: { residente: 'todos', mes: '' },
    ultimoArea: null,
    modoAcceso: 'entrar'
  };

  var $app = document.getElementById('app');
  var $usuario = document.getElementById('usuario');

  /* =================== Tema claro / oscuro =================== */
  // Automático sigue el ajuste del dispositivo. La elección se recuerda en este navegador.

  var TEMAS = {
    auto: { sig: 'claro', txt: 'Tema: automático', svg: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" stroke="none"/>' },
    claro: { sig: 'oscuro', txt: 'Tema: claro', svg: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>' },
    oscuro: { sig: 'auto', txt: 'Tema: oscuro', svg: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>' }
  };
  function temaGuardado() { try { var t = localStorage.getItem('rr-tema'); return TEMAS[t] ? t : 'auto'; } catch (e) { return 'auto'; } }
  function aplicarTema(t) {
    var raiz = document.documentElement;
    if (t === 'auto') delete raiz.dataset.theme; else raiz.dataset.theme = t === 'claro' ? 'light' : 'dark';
    var oscuro = t === 'oscuro' || (t === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    var meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.content = oscuro ? '#111317' : '#f5f6f8';
    var b = document.getElementById('tema');
    if (b) {
      b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + TEMAS[t].svg + '</svg>';
      b.title = TEMAS[t].txt + ' (pulsa para cambiar)';
      b.setAttribute('aria-label', TEMAS[t].txt + '. Pulsa para cambiar.');
    }
  }
  (function iniciarTema() {
    var b = document.getElementById('tema');
    aplicarTema(temaGuardado());
    if (b) b.onclick = function () {
      var t = TEMAS[temaGuardado()].sig;
      try { localStorage.setItem('rr-tema', t); } catch (e) {}
      aplicarTema(t);
    };
    if (window.matchMedia) {
      var mq = matchMedia('(prefers-color-scheme: dark)');
      var alCambiar = function () { if (temaGuardado() === 'auto') aplicarTema('auto'); };
      if (mq.addEventListener) mq.addEventListener('change', alCambiar); else if (mq.addListener) mq.addListener(alCambiar);
    }
  })();

  /* =================== Fechas y cursos =================== */

  function hoyTxt() { return fechaTxt(new Date()); }
  function fechaTxt(d) { return d.getFullYear() + '-' + dos(d.getMonth() + 1) + '-' + dos(d.getDate()); }
  function dos(n) { return (n < 10 ? '0' : '') + n; }
  function aFecha(t) { var p = t.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function cursoDe(t) { var a = +t.slice(0, 4), m = +t.slice(5, 7); return m >= MES_INICIO ? a : a - 1; }
  function nombreCurso(c) { return c + '–' + String(c + 1).slice(2); }
  function nivelEnCurso(r, curso) { return curso - r.anio_inicio + 1; }
  function nivelTxt(n) { return n < 1 ? 'Aún no empieza' : n > 4 ? 'Finalizado' : 'R' + n; }
  function lunes(t) { var d = aFecha(t); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return fechaTxt(d); }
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
    var inicio = curso + '-' + dos(MES_INICIO) + '-01';
    var fin = sumarDias((curso + 1) + '-' + dos(MES_INICIO) + '-01', -1);
    var hoy = hoyTxt(), tope = hoy < fin ? hoy : fin, cubos = [];
    if (agrupar === 'mes') {
      for (var i = 0; i < 12; i++) {
        var m = (MES_INICIO - 1 + i) % 12, a = curso + (MES_INICIO - 1 + i >= 12 ? 1 : 0);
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
    clearTimeout(avisar.t); avisar.t = setTimeout(function () { el.hidden = true; }, error ? 5500 : 2600);
  }
  function cargando(txt) { $app.innerHTML = '<p class="cargando">' + esc(txt || 'Cargando…') + '</p>'; }
  function residentes() { return estado.datos.personas.filter(function (p) { return p.rol === 'residente'; }); }
  function esPrueba(id) { var p = residentePorId(id); return !!(p && p.prueba); }
  function registrosOficiales() { return estado.datos.registros.filter(function (r) { return !esPrueba(r.residente_id); }); }
  function residentePorId(id) { return estado.datos.personas.filter(function (r) { return r.id === id; })[0]; }
  function catalogoActivo() { return estado.datos.catalogo.filter(function (c) { return c.activo; }); }
  function cifra(valor, etiqueta, detalle) {
    return '<div class="cifra"><span>' + esc(etiqueta) + '</span><b>' + valor + '</b>' + (detalle ? '<small>' + esc(detalle) + '</small>' : '') + '</div>';
  }
  function detalleRI(c) { return c.realizadas + ' realizadas · ' + c.informadas + ' informadas'; }
  function bloqueDemo() {
    return MODO_DEMO ? '<p class="demo"><b>Modo demo.</b> Los datos son inventados y solo se guardan en este navegador. Cuando conectes Supabase, desaparecerá este aviso.</p>' : '';
  }
  function ocupado(boton, txt) { boton.dataset.txt = boton.textContent; boton.disabled = true; boton.textContent = txt; }
  function libre(boton) { boton.disabled = false; if (boton.dataset.txt) boton.textContent = boton.dataset.txt; }

  /* =================== Arranque y sesión =================== */

  function iniciar() {
    cargando();
    Backend.sesion().then(function (hay) {
      if (!hay) return pintarAcceso();
      return recargar();
    }).catch(function (e) { avisar(e.message, true); pintarAcceso(); });
  }

  function recargar() {
    return Backend.cargar().then(function (res) {
      estado.yo = res.yo;
      estado.datos = res.datos;
      if (estado.filtros.curso == null) estado.filtros.curso = cursoDe(hoyTxt());
      pintar();
    });
  }

  function salir() {
    Backend.salir().finally(function () {
      estado.yo = estado.datos = null;
      pintarAcceso();
    });
  }

  function pintar() {
    $usuario.innerHTML = '<span>' + esc(estado.yo.alias) + '</span><button class="btn enlace" id="salir">Salir</button>';
    document.getElementById('salir').onclick = salir;
    if (estado.yo.rol === 'tutora') pintarTutora(); else pintarResidente();
  }

  /* =================== Pantalla de acceso =================== */

  function pintarAcceso() {
    $usuario.innerHTML = '';
    var crear = estado.modoAcceso === 'crear';
    $app.innerHTML =
      '<div class="acceso"><form class="tarjeta" id="f-acceso" novalidate>' +
      '<div><h1>' + (crear ? 'Crear cuenta' : 'Entrar') + '</h1><p class="sub">Registro de actividad de los residentes de Neurofisiología.</p></div>' +
      (MODO_DEMO ? '<p class="demo"><b>Modo demo.</b> Entra con <b>tutora@demo.es</b> o con <b>res-a@demo.es</b> (también res-b, res-c, res-d). La contraseña es <b>demo1234</b>.</p>' : '') +
      '<div class="segmentos" role="tablist">' +
        '<input type="radio" name="modo" id="m-entrar" value="entrar"' + (crear ? '' : ' checked') + '><label for="m-entrar">Entrar</label>' +
        '<input type="radio" name="modo" id="m-crear" value="crear"' + (crear ? ' checked' : '') + '><label for="m-crear">Primera vez</label>' +
      '</div>' +
      (crear ? '<p class="sub">Usa el correo con el que te dio de alta tu tutora y elige una contraseña.</p>' : '') +
      '<label>Correo electrónico<input name="email" type="email" autocomplete="email" autocapitalize="none" spellcheck="false" required></label>' +
      '<label>Contraseña<input name="pass" type="password" autocomplete="' + (crear ? 'new-password' : 'current-password') + '" minlength="8" required>' +
        (crear ? '<span class="ayuda">Mínimo 8 caracteres.</span>' : '') + '</label>' +
      (crear ? '<label>Repite la contraseña<input name="pass2" type="password" autocomplete="new-password" required></label>' : '') +
      '<button class="btn ancho" type="submit">' + (crear ? 'Crear cuenta' : 'Entrar') + '</button>' +
      '<p class="mini">' + (crear ? 'La primera cuenta que se crea es la de la tutora.' : '¿Has olvidado la contraseña? Avisa a tu tutora para que te permita crearla de nuevo.') + '</p>' +
      '</form></div>';
    var f = document.getElementById('f-acceso');
    f.email.focus();
    f.querySelectorAll('input[name=modo]').forEach(function (i) {
      i.onchange = function () { estado.modoAcceso = i.value; var e = f.email.value; pintarAcceso(); document.querySelector('#f-acceso [name=email]').value = e; };
    });
    f.onsubmit = function (ev) {
      ev.preventDefault();
      var email = f.email.value.trim().toLowerCase(), pass = f.pass.value;
      if (!/^\S+@\S+\.\S+$/.test(email)) return avisar('Escribe un correo válido.', true);
      if (crear && pass.length < 8) return avisar('La contraseña debe tener al menos 8 caracteres.', true);
      if (crear && pass !== f.pass2.value) return avisar('Las contraseñas no coinciden.', true);
      if (!pass) return avisar('Escribe tu contraseña.', true);
      var boton = f.querySelector('button[type=submit]');
      ocupado(boton, crear ? 'Creando…' : 'Entrando…');
      (crear ? Backend.crearCuenta(email, pass) : Backend.entrar(email, pass))
        .then(function () { estado.modoAcceso = 'entrar'; return recargar(); })
        .catch(function (e) { avisar(e.message, true); libre(boton); });
    };
  }

  /* =================== Vista del residente =================== */

  function pintarResidente() {
    var r = estado.yo;
    var regs = estado.datos.registros.slice().sort(function (a, b) { return b.fecha.localeCompare(a.fecha) || (b.creado || '').localeCompare(a.creado || ''); });
    var curso = cursoDe(hoyTxt());
    var nivel = nivelEnCurso(r, curso);
    var sem = rangoSemana(), mes = rangoMes();
    var cs = cuenta(enRango(regs, sem[0], sem[1])), cm = cuenta(enRango(regs, mes[0], mes[1])), cc = cuenta(deCurso(regs, curso));

    $app.innerHTML =
      bloqueDemo() +
      '<div class="cabecera"><div><h1>Hola, ' + esc(r.alias) + '</h1><p class="sub">' + nivelTxt(nivel) + ' · curso ' + nombreCurso(curso) + '</p></div></div>' +
      (r.prueba ? '<p class="demo"><b>Cuenta de prueba.</b> Lo que registres aquí no cuenta en las estadísticas.</p>' : '') +
      (r.activo ? formularioRegistro(nivel) : '<p class="demo">Tu acceso para registrar está desactivado. Puedes consultar tu actividad. Si es un error, habla con tu tutora.</p>') +
      '<section class="tarjeta"><h2>Tu actividad</h2><div class="cifras">' +
        cifra(cs.total, 'Esta semana', detalleRI(cs)) + cifra(cm.total, 'Este mes', detalleRI(cm)) + cifra(cc.total, 'Este curso', detalleRI(cc)) +
      '</div></section>' +
      '<section class="tarjeta"><h2>Últimos registros</h2>' + listaRegistros(regs.slice(0, 10), false) +
      (regs.length > 10 ? '<p class="mini">Se muestran los 10 más recientes de ' + regs.length + '. Tu tutora ve el historial completo.</p>' : '') + '</section>';
    activarFormulario();
    activarBorrado();
  }

  function formularioRegistro(nivel) {
    var cat = catalogoActivo();
    var areas = [];
    cat.forEach(function (c) { if (areas.indexOf(c.area) < 0) areas.push(c.area); });
    if (!areas.length) return '<p class="demo">Aún no hay pruebas en el catálogo. Tu tutora debe añadirlas.</p>';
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
      '<fieldset class="grupo-campo"><legend class="sr">Participación</legend>' +
        '<span class="etq">¿Qué hiciste?</span>' +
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
      var pr = catalogoActivo().filter(function (c) { return c.area === f.area.value; });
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
      var cantidad = parseInt(f.cantidad.value, 10);
      if (!(cantidad >= 1 && cantidad <= 50)) return avisar('La cantidad debe estar entre 1 y 50.', true);
      var boton = f.querySelector('button[type=submit]');
      ocupado(boton, 'Guardando…');
      var datos = {
        residente_id: estado.yo.id, fecha: f.fecha.value, area: f.area.value, prueba: f.prueba.value,
        participacion: f.querySelector('input[name=participacion]:checked').value,
        cantidad: cantidad, nota: f.nota.value.trim()
      };
      estado.ultimoArea = datos.area;
      Backend.anadirRegistro(datos).then(function (reg) {
        estado.datos.registros.push(reg);
        avisar('Guardado: ' + (reg.cantidad > 1 ? reg.cantidad + ' × ' : '') + reg.prueba);
        pintar();
      }).catch(function (e) { avisar(e.message, true); libre(boton); });
    };
  }

  function listaRegistros(regs, conResidente) {
    if (!regs.length) return '<p class="vacio">Todavía no hay registros.</p>';
    return '<ul class="lista">' + regs.map(function (r) {
      var res = conResidente ? residentePorId(r.residente_id) : null;
      return '<li><div><div class="t">' + (r.cantidad > 1 ? r.cantidad + ' × ' : '') + esc(r.prueba) + '</div>' +
        '<div class="m">' + fechaLarga(r.fecha) + ' · ' + esc(r.area) + ' · ' + PART[r.participacion] +
        (res ? ' · <b>' + esc(res.alias) + '</b> (R' + r.nivel + ')' + (res.prueba ? ' <span class="etiqueta gris">Prueba</span>' : '') : '') +
        (r.nota ? ' · <i>' + esc(r.nota) + '</i>' : '') + '</div></div>' +
        '<button class="btn peligro peq" data-borrar="' + esc(r.id) + '" aria-label="Borrar registro">Borrar</button></li>';
    }).join('') + '</ul>';
  }

  function activarBorrado() {
    $app.querySelectorAll('[data-borrar]').forEach(function (b) {
      b.onclick = function () {
        if (!confirm('¿Borrar este registro? No se puede deshacer.')) return;
        b.disabled = true;
        Backend.borrarRegistro(b.dataset.borrar).then(function () {
          estado.datos.registros = estado.datos.registros.filter(function (r) { return r.id !== b.dataset.borrar; });
          avisar('Registro borrado'); pintar();
        }).catch(function (e) { avisar(e.message, true); b.disabled = false; });
      };
    });
  }

  /* =================== Vista de la tutora =================== */

  function pintarTutora() {
    var tabs = [['resumen', 'Resumen'], ['registros', 'Registros'], ['residentes', 'Residentes'], ['catalogo', 'Pruebas']];
    $app.innerHTML = bloqueDemo() +
      '<div class="pestanas" role="tablist">' + tabs.map(function (t) {
        return '<button role="tab" data-tab="' + t[0] + '" aria-selected="' + (estado.pestana === t[0]) + '">' + t[1] + '</button>';
      }).join('') + '</div><div id="panel" class="panel"></div>';
    $app.querySelectorAll('[data-tab]').forEach(function (b) {
      b.onclick = function () { estado.pestana = b.dataset.tab; pintarTutora(); };
    });
    var panel = document.getElementById('panel');
    if (estado.pestana === 'resumen') pintarResumen(panel);
    else if (estado.pestana === 'registros') pintarRegistrosTutora(panel);
    else if (estado.pestana === 'residentes') pintarResidentes(panel);
    else pintarCatalogo(panel);
  }

  function cursosDisponibles() {
    var set = {}; set[cursoDe(hoyTxt())] = 1;
    registrosOficiales().forEach(function (r) { set[cursoDe(r.fecha)] = 1; });
    return Object.keys(set).map(Number).sort(function (a, b) { return b - a; });
  }

  function residentesDelCurso(curso) {
    var ids = {};
    deCurso(registrosOficiales(), curso).forEach(function (r) { ids[r.residente_id] = 1; });
    return residentes().filter(function (r) {
      if (r.prueba) return false;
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

    var regsCurso = deCurso(registrosOficiales(), f.curso);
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
      '<div class="fila">' +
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
      (residentes().some(function (r) { return r.prueba; }) ? '<p class="mini">Las cuentas de prueba no se incluyen en el resumen ni en el CSV.</p>' : '') +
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
    var cols = cubos.map(function (c) {
      var tip = c.tit + ': ' + c.c.total + ' pruebas (' + c.c.realizadas + ' realizadas, ' + c.c.informadas + ' informadas)';
      return '<div class="col' + (c.c.total ? '' : ' cero') + '" tabindex="0" data-tip="' + esc(tip) + '" aria-label="' + esc(tip) + '"><i style="height:' + (c.c.total / escala * 100) + '%"></i></div>';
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
      var ancho = tip.offsetWidth;
      var x = Math.max(ancho / 2, Math.min(rg.width - ancho / 2, rc.left - rg.left + rc.width / 2));
      tip.style.left = x + 'px';
      tip.style.top = Math.min(barra.top - rg.top, 150) + 'px';
    }
    g.querySelectorAll('.col').forEach(function (c) {
      c.onmouseenter = c.onfocus = c.onclick = function () { mostrar(c); };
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
      return [r.fecha, res ? res.alias : '', 'R' + r.nivel, r.area, r.prueba, PART[r.participacion], r.cantidad, r.nota]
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
    panel.innerHTML =
      '<div class="fila">' +
        '<label>Residente<select id="rr"><option value="todos">Todos</option>' + residentes().map(function (r) {
          return '<option value="' + esc(r.id) + '"' + (r.id === f.residente ? ' selected' : '') + '>' + esc(r.alias) + '</option>'; }).join('') + '</select></label>' +
        '<label>Mes<select id="rm"><option value="">Todos</option>' + meses.map(function (m) {
          return '<option value="' + m + '"' + (m === f.mes ? ' selected' : '') + '>' + MESES_L[+m.slice(5) - 1] + ' ' + m.slice(0, 4) + '</option>'; }).join('') + '</select></label>' +
      '</div>' +
      '<section class="tarjeta"><div class="cabecera"><h2>' + filtrados.length + ' registros</h2><span class="mini">' + cuenta(filtrados).total + ' pruebas</span></div>' +
      listaRegistros(filtrados.slice(0, 200), true) +
      (filtrados.length > 200 ? '<p class="mini">Se muestran 200. Filtra por mes o descarga el CSV desde Resumen para verlos todos.</p>' : '') + '</section>';
    document.getElementById('rr').onchange = function (e) { f.residente = e.target.value; pintarTutora(); };
    document.getElementById('rm').onchange = function (e) { f.mes = e.target.value; pintarTutora(); };
    activarBorrado();
  }

  function pintarResidentes(panel) {
    var curso = cursoDe(hoyTxt());
    var lista = residentes().sort(function (a, b) { return b.anio_inicio - a.anio_inicio || a.alias.localeCompare(b.alias, 'es'); });
    panel.innerHTML =
      '<section class="tarjeta"><div><h2>Residentes</h2><p class="sub">El año de residencia se calcula solo: cada ' + MESES_L[MES_INICIO - 1] + ' todos suben un año, y al terminar R4 pasan a «Finalizado». Sus registros conservan el año que tenían en ese momento.</p></div>' +
      (lista.length ? '<div class="tabla-env"><table><thead><tr><th>Alias</th><th class="ocultar-movil">Correo</th><th>Ahora</th><th>Cuenta</th><th></th></tr></thead><tbody>' +
        lista.map(function (r) {
          var n = nivelEnCurso(r, curso);
          return '<tr><td><b>' + esc(r.alias) + '</b>' + (r.prueba ? ' <span class="etiqueta gris">Prueba</span>' : '') + (r.activo ? '' : '<br><span class="mini">Sin permiso para registrar</span>') + '</td>' +
            '<td class="ocultar-movil">' + esc(r.email) + '</td>' +
            '<td><span class="etiqueta' + (n >= 1 && n <= 4 ? '' : ' gris') + '">' + nivelTxt(n) + '</span></td>' +
            '<td>' + (r.tiene_cuenta ? '<span class="mini">Creada</span>' : '<span class="etiqueta gris">Pendiente</span>') + '</td>' +
            '<td class="n"><button class="btn enlace" data-editar="' + esc(r.id) + '">Editar</button></td></tr>';
        }).join('') + '</tbody></table></div>' : '<p class="vacio">Aún no hay residentes.</p>') +
      '</section>' +
      '<form class="tarjeta" id="f-res" novalidate><div><h2 id="f-res-tit">Añadir residente</h2>' +
        '<p class="sub">Después, el residente abre la app, elige «Primera vez» y crea su contraseña con este mismo correo.</p></div>' +
        '<input type="hidden" name="id">' +
        '<div class="fila">' +
          '<label>Alias<input name="alias" maxlength="30" placeholder="Ej.: R-AMG" required><span class="ayuda">Iniciales o un código, no el nombre</span></label>' +
          '<label>Correo<input name="email" type="email" autocapitalize="none" spellcheck="false" required><span class="ayuda">Con el que entrará</span></label>' +
          '<label>Empezó la residencia en<select name="anio_inicio">' + opcionesAnio(curso) + '</select><span class="ayuda">Curso en el que fue R1</span></label>' +
        '</div>' +
        '<label class="check"><input type="checkbox" name="activo" checked> Puede registrar actividad</label>' +
        '<label class="check"><input type="checkbox" name="prueba"> Cuenta de prueba <span class="ayuda">(no cuenta en las estadísticas)</span></label>' +
        '<div class="acciones"><button class="btn" type="submit">Guardar residente</button><button class="btn sec" type="button" id="f-res-cancelar" hidden>Cancelar</button></div>' +
      '</form>' +
      '<section class="tarjeta"><h2>Si alguien olvida su contraseña</h2><p class="sub">' +
        (MODO_DEMO ? 'En el modo demo no hace falta.' :
        'Entra en Supabase › <b>Authentication › Users</b>, busca su correo y elige <b>Delete user</b>. Sus registros no se borran. Después, el residente vuelve a crear la contraseña con «Primera vez».') +
      '</p></section>';

    var f = document.getElementById('f-res');
    function limpiar() {
      f.reset(); f.id.value = ''; f.anio_inicio.innerHTML = opcionesAnio(curso);
      document.getElementById('f-res-tit').textContent = 'Añadir residente';
      document.getElementById('f-res-cancelar').hidden = true;
    }
    document.getElementById('f-res-cancelar').onclick = limpiar;
    panel.querySelectorAll('[data-editar]').forEach(function (b) {
      b.onclick = function () {
        var r = residentePorId(b.dataset.editar);
        f.id.value = r.id; f.alias.value = r.alias; f.email.value = r.email; f.anio_inicio.innerHTML = opcionesAnio(r.anio_inicio); f.activo.checked = r.activo; f.prueba.checked = !!r.prueba;
        document.getElementById('f-res-tit').textContent = 'Editar ' + r.alias;
        document.getElementById('f-res-cancelar').hidden = false;
        f.scrollIntoView({ behavior: 'smooth', block: 'start' }); f.alias.focus();
      };
    });
    f.onsubmit = function (ev) {
      ev.preventDefault();
      var d = { id: f.id.value || null, alias: f.alias.value.trim(), email: f.email.value.trim().toLowerCase(), anio_inicio: Number(f.anio_inicio.value), activo: f.activo.checked, prueba: f.prueba.checked };
      if (!d.alias) return avisar('Pon un alias.', true);
      if (!/^\S+@\S+\.\S+$/.test(d.email)) return avisar('Escribe un correo válido.', true);
      var boton = f.querySelector('button[type=submit]'); ocupado(boton, 'Guardando…');
      Backend.guardarPersona(d).then(function (p) {
        var lista = estado.datos.personas, i = lista.findIndex(function (x) { return x.id === p.id; });
        if (i >= 0) lista[i] = p; else lista.push(p);
        avisar('Residente guardado'); pintarTutora();
      }).catch(function (e) { avisar(e.message, true); libre(boton); });
    };
  }

  function opcionesAnio(sel) {
    var actual = cursoDe(hoyTxt()), html = '';
    for (var c = actual + 1; c >= actual - 6; c--) {
      html += '<option value="' + c + '"' + (c === sel ? ' selected' : '') + '>' + nombreCurso(c) + ' → hoy ' + nivelTxt(actual - c + 1) + '</option>';
    }
    return html;
  }

  function pintarCatalogo(panel) {
    var cat = estado.datos.catalogo.slice().sort(function (a, b) { return a.nivel - b.nivel || a.area.localeCompare(b.area, 'es') || a.prueba.localeCompare(b.prueba, 'es'); });
    var areas = []; cat.forEach(function (c) { if (areas.indexOf(c.area) < 0) areas.push(c.area); });
    var html = '', grupo = null;
    cat.forEach(function (c) {
      var g = 'R' + c.nivel + ' · ' + c.area;
      if (g !== grupo) { grupo = g; html += '<tr class="grupo"><td colspan="2">' + esc(g) + '</td></tr>'; }
      html += '<tr><td' + (c.activo ? '' : ' class="apagado"') + '>' + esc(c.prueba) + (c.activo ? '' : ' <span class="etiqueta gris">Oculta</span>') + '</td>' +
        '<td class="n"><button class="btn enlace" data-alternar="' + c.id + '">' + (c.activo ? 'Ocultar' : 'Mostrar') + '</button></td></tr>';
    });
    panel.innerHTML =
      '<form class="tarjeta" id="f-cat" novalidate><div><h2>Añadir prueba</h2><p class="sub">Aparecerá en el formulario de los residentes. Las del año de cada residente salen primero.</p></div>' +
        '<div class="fila">' +
          '<label>Año<select name="nivel"><option value="1">R1</option><option value="2">R2</option><option value="3">R3</option><option value="4">R4</option></select></label>' +
          '<label>Área<input name="area" list="areas" maxlength="80" placeholder="Ej.: EEG adulto" required><datalist id="areas">' + areas.map(function (a) { return '<option value="' + esc(a) + '">'; }).join('') + '</datalist></label>' +
          '<label>Prueba<input name="prueba" maxlength="120" placeholder="Ej.: EEG ambulatorio" required></label>' +
        '</div>' +
        '<div class="acciones"><button class="btn" type="submit">Añadir</button></div>' +
      '</form>' +
      '<section class="tarjeta"><div><h2>Catálogo</h2><p class="sub">Ocultar una prueba la quita del formulario, pero sus registros se conservan en las estadísticas.</p></div>' +
        '<div class="tabla-env"><table><tbody>' + html + '</tbody></table></div></section>';

    var f = document.getElementById('f-cat');
    f.onsubmit = function (ev) {
      ev.preventDefault();
      var d = { nivel: Number(f.nivel.value), area: f.area.value.trim(), prueba: f.prueba.value.trim(), activo: true };
      if (!d.area || !d.prueba) return avisar('Escribe el área y la prueba.', true);
      var boton = f.querySelector('button[type=submit]'); ocupado(boton, 'Añadiendo…');
      Backend.guardarPrueba(d).then(function (c) {
        estado.datos.catalogo.push(c); avisar('Prueba añadida'); pintarTutora();
      }).catch(function (e) { avisar(e.message, true); libre(boton); });
    };
    panel.querySelectorAll('[data-alternar]').forEach(function (b) {
      b.onclick = function () {
        var c = estado.datos.catalogo.filter(function (x) { return String(x.id) === b.dataset.alternar; })[0];
        b.disabled = true;
        Backend.guardarPrueba({ id: c.id, activo: !c.activo }).then(function (n) {
          c.activo = n.activo; pintarTutora();
        }).catch(function (e) { avisar(e.message, true); b.disabled = false; });
      };
    });
  }

  /* =================== Conexión con Supabase =================== */

  function traducirError(e) {
    var msg = (e && (e.message || e.error_description || e.msg)) || String(e || '');
    var code = e && e.code;
    if (e && e.name === 'AuthRetryableFetchError') {
      if (!e.status) return 'Sin conexión. Revisa tu internet e inténtalo de nuevo.';
      return 'El servidor no responde. Si nadie ha usado la app en una semana, el proyecto puede estar en pausa: la tutora lo reactiva desde Supabase.';
    }
    if (/Failed to fetch|NetworkError|Load failed|network/i.test(msg)) return 'Sin conexión. Revisa tu internet e inténtalo de nuevo.';
    if (/Invalid login credentials/i.test(msg)) return 'Correo o contraseña incorrectos.';
    if (/already registered|already exists|CUENTA_YA_EXISTE/i.test(msg)) return 'Ese correo ya tiene cuenta. Elige «Entrar».';
    if (/Database error saving new user|CORREO_NO_AUTORIZADO/i.test(msg)) return 'Este correo no está dado de alta, o ya tiene cuenta. Pide a tu tutora que lo revise.';
    if (/Email not confirmed/i.test(msg)) return 'Falta confirmar el correo. Avisa a tu tutora: hay que desactivar «Confirm email» en Supabase (paso 1.4 de la guía).';
    if (/Password should be|weak/i.test(msg)) return 'La contraseña es demasiado débil. Usa al menos 8 caracteres.';
    if (/Signups not allowed|signup.*disabled/i.test(msg)) return 'La creación de cuentas está desactivada en Supabase.';
    if (/rate limit|too many/i.test(msg)) return 'Demasiados intentos. Espera unos minutos.';
    if (/JWT|session.*(missing|expired)|refresh token/i.test(msg)) return 'Tu sesión ha caducado. Vuelve a entrar.';
    if (code === 'PGRST204' || /column.*prueba|prueba.*column/i.test(msg)) return 'Falta actualizar la base de datos a la V0.03: ejecuta supabase/v0.03.sql en Supabase.';
    if (code === '23505') return /email/.test(msg) ? 'Ya existe un residente con ese correo.' : /alias/.test(msg) ? 'Ya existe alguien con ese alias.' : 'Ese elemento ya existe.';
    if (code === '23503') return 'No se puede borrar porque tiene registros asociados.';
    if (code === '42501' || /row-level security|permission denied/i.test(msg)) return 'No tienes permiso para hacer esto.';
    if (/fecha no puede ser futura|Residente no válido/i.test(msg)) return msg;
    return 'Algo ha fallado: ' + msg;
  }

  function SupabaseBackend() {
    var sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true } });
    function ok(res) { if (res.error) throw res.error; return res.data; }
    function envolver(p) { return p.catch(function (e) { throw new Error(traducirError(e)); }); }

    function todosLosRegistros() {
      var paso = 1000, todos = [];
      function pagina(desde) {
        return sb.from('registros').select('id,residente_id,fecha,nivel,area,prueba,participacion,cantidad,nota,creado')
          .order('fecha', { ascending: true }).order('id').range(desde, desde + paso - 1)
          .then(ok).then(function (filas) {
            todos = todos.concat(filas);
            return filas.length === paso ? pagina(desde + paso) : todos;
          });
      }
      return pagina(0);
    }

    return {
      sesion: function () { return envolver(sb.auth.getSession().then(ok).then(function (d) { return !!d.session; })); },
      entrar: function (email, pass) { return envolver(sb.auth.signInWithPassword({ email: email, password: pass }).then(ok)); },
      crearCuenta: function (email, pass) {
        return envolver(sb.auth.signUp({ email: email, password: pass }).then(function (res) {
          // Supabase responde con un error 500 genérico cuando la base de datos rechaza el correo.
          var e = res.error;
          if (e && e.name === 'AuthRetryableFetchError' && e.status === 500) throw new Error('CORREO_NO_AUTORIZADO');
          return ok(res);
        }).then(function (d) {
          if (!d.session) throw new Error('Email not confirmed');
        }));
      },
      salir: function () { return sb.auth.signOut().catch(function () {}); },
      cargar: function () {
        return envolver(sb.auth.getUser().then(ok).then(function (u) {
          return Promise.all([
            sb.from('personas').select('*').then(ok),
            sb.from('catalogo').select('id,nivel,area,prueba,activo').order('nivel').order('area').order('prueba').then(ok),
            todosLosRegistros()
          ]).then(function (r) {
            var personas = r[0].map(function (p) { p.tiene_cuenta = !!p.user_id; return p; });
            var yo = personas.filter(function (p) { return p.user_id === u.user.id; })[0];
            if (!yo) { sb.auth.signOut(); throw new Error('Tu cuenta no está vinculada a ningún residente. Habla con tu tutora.'); }
            return { yo: yo, datos: { personas: personas, catalogo: r[1], registros: r[2] } };
          });
        }));
      },
      anadirRegistro: function (d) {
        return envolver(sb.from('registros').insert(d).select('id,residente_id,fecha,nivel,area,prueba,participacion,cantidad,nota,creado').single().then(ok));
      },
      borrarRegistro: function (id) {
        return envolver(sb.from('registros').delete().eq('id', id).select('id').then(ok).then(function (f) {
          if (!f.length) throw new Error('permission denied');
        }));
      },
      guardarPersona: function (d) {
        var campos = { alias: d.alias, email: d.email, anio_inicio: d.anio_inicio, activo: d.activo, prueba: d.prueba };
        var q = d.id ? sb.from('personas').update(campos).eq('id', d.id) : sb.from('personas').insert(campos);
        return envolver(q.select('*').single().then(ok).then(function (p) { p.tiene_cuenta = !!p.user_id; return p; }));
      },
      guardarPrueba: function (d) {
        var q = d.id ? sb.from('catalogo').update({ activo: d.activo }).eq('id', d.id)
                     : sb.from('catalogo').insert({ nivel: d.nivel, area: d.area, prueba: d.prueba, activo: true });
        return envolver(q.select('id,nivel,area,prueba,activo').single().then(ok));
      }
    };
  }

  /* =================== Modo demo (sin servidor) =================== */

  function DemoBackend() {
    var CLAVE = 'rr-demo-v3', CLAVE_SES = 'rr-demo-sesion';
    var CAT = [
      [1, 'Neurología', 'Consulta externa'], [1, 'Neurología', 'Paciente de planta'], [1, 'Neurología', 'Interconsulta'], [1, 'Neurología', 'Guardia'],
      [1, 'Psicología', 'Entrevista / valoración'], [1, 'Psicología', 'Test neuropsicológico'],
      [1, 'Neuropediatría', 'Consulta externa'], [1, 'Neuropediatría', 'Paciente de planta'],
      [1, 'Neurofisiología', 'EEG (aprendizaje)'], [1, 'Neurofisiología', 'EMG / ENG (aprendizaje)'], [1, 'Neurofisiología', 'Potenciales evocados (aprendizaje)'],
      [2, 'EEG adulto', 'EEG basal de vigilia'], [2, 'EEG adulto', 'EEG con privación de sueño'], [2, 'EEG adulto', 'Vídeo-EEG prolongado'], [2, 'EEG adulto', 'EEG portátil / UCI'], [2, 'EEG adulto', 'Polisomnografía'],
      [2, 'EEG infantil', 'EEG neonatal'], [2, 'EEG infantil', 'EEG pediátrico de vigilia'], [2, 'EEG infantil', 'EEG pediátrico de sueño'], [2, 'EEG infantil', 'Vídeo-EEG pediátrico'],
      [3, 'Electroneurografía', 'Conducción nerviosa motora'], [3, 'Electroneurografía', 'Conducción nerviosa sensitiva'], [3, 'Electroneurografía', 'Reflejos (H, F, parpadeo)'],
      [3, 'Electromiografía', 'EMG con aguja'], [3, 'Estudio de placa', 'Estimulación repetitiva'], [3, 'Estudio de placa', 'EMG de fibra única'],
      [4, 'Potenciales evocados', 'PEV (visuales)'], [4, 'Potenciales evocados', 'PEATC (auditivos de tronco)'], [4, 'Potenciales evocados', 'PESS (somatosensoriales)'], [4, 'Potenciales evocados', 'PEM (motores)'],
      [4, 'Monitorización intraoperatoria', 'Cirugía de columna'], [4, 'Monitorización intraoperatoria', 'Cirugía de fosa posterior'], [4, 'Monitorización intraoperatoria', 'Cirugía supratentorial / mapeo'],
      [4, 'Monitorización intraoperatoria', 'Cirugía vascular'], [4, 'Monitorización intraoperatoria', 'Otra cirugía']
    ];

    function semilla() {
      var curso = cursoDe(hoyTxt());
      var personas = [
        { id: 't0', email: 'tutora@demo.es', alias: 'Tutora', rol: 'tutora', anio_inicio: null, activo: true, tiene_cuenta: true },
        { id: 'a1', email: 'res-a@demo.es', alias: 'Res-A', rol: 'residente', anio_inicio: curso, activo: true, tiene_cuenta: true },
        { id: 'b2', email: 'res-b@demo.es', alias: 'Res-B', rol: 'residente', anio_inicio: curso - 1, activo: true, tiene_cuenta: true },
        { id: 'c3', email: 'res-c@demo.es', alias: 'Res-C', rol: 'residente', anio_inicio: curso - 2, activo: true, tiene_cuenta: true },
        { id: 'd4', email: 'res-d@demo.es', alias: 'Res-D', rol: 'residente', anio_inicio: curso - 3, activo: true, tiene_cuenta: true }
      ];
      var catalogo = CAT.map(function (c, i) { return { id: i + 1, nivel: c[0], area: c[1], prueba: c[2], activo: true }; });
      var regs = [], n = 0, s = 7;
      function azar() { s = (s * 9301 + 49297) % 233280; return s / 233280; }
      var hoy = hoyTxt();
      for (var d = (curso - 1) + '-' + dos(MES_INICIO) + '-01'; d <= hoy; d = sumarDias(d, 1)) {
        var dia = aFecha(d).getDay(); if (dia === 0 || dia === 6) continue;
        personas.forEach(function (r) {
          if (r.rol !== 'residente') return;
          var nivel = cursoDe(d) - r.anio_inicio + 1;
          if (nivel < 1 || nivel > 4) return;
          var opciones = catalogo.filter(function (c) { return c.nivel === nivel; });
          for (var k = Math.floor(azar() * 3); k > 0; k--) {
            var c = opciones[Math.floor(azar() * opciones.length)], p = azar();
            regs.push({ id: 'd' + (n++), fecha: d, residente_id: r.id, nivel: nivel, area: c.area, prueba: c.prueba,
              participacion: p < .45 ? 'realizada' : p < .7 ? 'informada' : 'ambas', cantidad: azar() < .8 ? 1 : 2, nota: '', creado: d });
          }
        });
      }
      return { personas: personas, catalogo: catalogo, registros: regs };
    }
    function leer() { try { var d = JSON.parse(localStorage.getItem(CLAVE)); if (d) return d; } catch (e) {} var x = semilla(); escribir(x); return x; }
    function escribir(d) { try { localStorage.setItem(CLAVE, JSON.stringify(d)); } catch (e) {} }
    function sesionId() { try { return localStorage.getItem(CLAVE_SES); } catch (e) { return null; } }
    function yo(db) { var id = sesionId(); return db.personas.filter(function (p) { return p.id === id; })[0]; }
    function fallo(m) { return Promise.reject(new Error(m)); }
    function copia(x) { return JSON.parse(JSON.stringify(x)); }

    return {
      sesion: function () { return Promise.resolve(!!yo(leer())); },
      entrar: function (email, pass) {
        var p = leer().personas.filter(function (x) { return x.email === email; })[0];
        if (!p || pass !== 'demo1234') return fallo('Correo o contraseña incorrectos.');
        try { localStorage.setItem(CLAVE_SES, p.id); } catch (e) {}
        return Promise.resolve();
      },
      crearCuenta: function (email) {
        var p = leer().personas.filter(function (x) { return x.email === email; })[0];
        return fallo(p ? 'Ese correo ya tiene cuenta. Elige «Entrar».' : 'Este correo no está dado de alta, o ya tiene cuenta. Pide a tu tutora que lo revise.');
      },
      salir: function () { try { localStorage.removeItem(CLAVE_SES); } catch (e) {} return Promise.resolve(); },
      cargar: function () {
        var db = leer(), y = yo(db);
        if (!y) return fallo('Tu sesión ha caducado. Vuelve a entrar.');
        var personas = db.personas, registros = db.registros;
        if (y.rol !== 'tutora') { personas = [y]; registros = registros.filter(function (r) { return r.residente_id === y.id; }); }
        return Promise.resolve(copia({ yo: y, datos: { personas: personas, catalogo: db.catalogo, registros: registros } }));
      },
      anadirRegistro: function (d) {
        var db = leer(), y = yo(db), r = db.personas.filter(function (p) { return p.id === d.residente_id; })[0];
        if (!r || (y.rol !== 'tutora' && r.id !== y.id)) return fallo('No tienes permiso para hacer esto.');
        var reg = { id: 'n' + Date.now(), residente_id: r.id, fecha: d.fecha, nivel: cursoDe(d.fecha) - r.anio_inicio + 1, area: d.area, prueba: d.prueba,
          participacion: d.participacion, cantidad: d.cantidad, nota: d.nota || '', creado: new Date().toISOString() };
        db.registros.push(reg); escribir(db); return Promise.resolve(copia(reg));
      },
      borrarRegistro: function (id) {
        var db = leer(), y = yo(db), antes = db.registros.length;
        db.registros = db.registros.filter(function (r) { return !(r.id === id && (y.rol === 'tutora' || r.residente_id === y.id)); });
        if (db.registros.length === antes) return fallo('No tienes permiso para hacer esto.');
        escribir(db); return Promise.resolve();
      },
      guardarPersona: function (d) {
        var db = leer();
        if (db.personas.some(function (p) { return p.id !== d.id && p.email === d.email; })) return fallo('Ya existe un residente con ese correo.');
        if (db.personas.some(function (p) { return p.id !== d.id && p.alias.toLowerCase() === d.alias.toLowerCase(); })) return fallo('Ya existe alguien con ese alias.');
        var p = db.personas.filter(function (x) { return x.id === d.id; })[0];
        if (p) { p.alias = d.alias; p.email = d.email; p.anio_inicio = d.anio_inicio; p.activo = d.activo; p.prueba = d.prueba; }
        else { p = { id: 'p' + Date.now(), email: d.email, alias: d.alias, rol: 'residente', anio_inicio: d.anio_inicio, activo: d.activo, prueba: d.prueba, tiene_cuenta: false }; db.personas.push(p); }
        escribir(db); return Promise.resolve(copia(p));
      },
      guardarPrueba: function (d) {
        var db = leer(), c;
        if (d.id) { c = db.catalogo.filter(function (x) { return x.id === d.id; })[0]; c.activo = d.activo; }
        else {
          if (db.catalogo.some(function (x) { return x.area === d.area && x.prueba === d.prueba; })) return fallo('Ese elemento ya existe.');
          c = { id: Date.now(), nivel: d.nivel, area: d.area, prueba: d.prueba, activo: true }; db.catalogo.push(c);
        }
        escribir(db); return Promise.resolve(copia(c));
      }
    };
  }

  var Backend;
  if (MODO_DEMO) Backend = DemoBackend();
  else if (!window.supabase) { $app.innerHTML = '<p class="cargando">No se pudo cargar la conexión con Supabase. Revisa tu internet y recarga la página.</p>'; return; }
  else Backend = SupabaseBackend();

  iniciar();
})();
