/**
 * Registro de actividad de residentes — servidor (Google Apps Script).
 *
 * Este archivo vive dentro de tu hoja de Google Sheets (Extensiones › Apps Script).
 * La app de GitHub Pages le envía peticiones y él lee/escribe en la hoja.
 *
 * Pestañas que usa (se crean solas la primera vez, con la función `preparar`):
 *   Residentes : id | alias | anio_inicio | pin | activo
 *   Catalogo   : nivel | area | prueba | activo
 *   Registros  : id | creado | fecha | residente_id | nivel | area | prueba | participacion | cantidad | nota
 *
 * El PIN de la tutora se guarda en Configuración del proyecto › Propiedades de la secuencia
 * de comandos, con el nombre ADMIN_PIN (la función `preparar` pone uno inicial: 0000).
 */

var MES_INICIO_CURSO = 6; // 6 = junio. El curso va de junio a mayo.

var CABECERAS = {
  Residentes: ['id', 'alias', 'anio_inicio', 'pin', 'activo'],
  Catalogo: ['nivel', 'area', 'prueba', 'activo'],
  Registros: ['id', 'creado', 'fecha', 'residente_id', 'nivel', 'area', 'prueba', 'participacion', 'cantidad', 'nota']
};

var CATALOGO_INICIAL = [
  [1, 'Neurología', 'Consulta externa'],
  [1, 'Neurología', 'Paciente de planta'],
  [1, 'Neurología', 'Interconsulta'],
  [1, 'Neurología', 'Guardia'],
  [1, 'Psicología', 'Entrevista / valoración'],
  [1, 'Psicología', 'Test neuropsicológico'],
  [1, 'Neuropediatría', 'Consulta externa'],
  [1, 'Neuropediatría', 'Paciente de planta'],
  [1, 'Neurofisiología', 'EEG (aprendizaje)'],
  [1, 'Neurofisiología', 'EMG / ENG (aprendizaje)'],
  [1, 'Neurofisiología', 'Potenciales evocados (aprendizaje)'],
  [2, 'EEG adulto', 'EEG basal de vigilia'],
  [2, 'EEG adulto', 'EEG con privación de sueño'],
  [2, 'EEG adulto', 'Vídeo-EEG prolongado'],
  [2, 'EEG adulto', 'EEG portátil / UCI'],
  [2, 'EEG adulto', 'Polisomnografía'],
  [2, 'EEG infantil', 'EEG neonatal'],
  [2, 'EEG infantil', 'EEG pediátrico de vigilia'],
  [2, 'EEG infantil', 'EEG pediátrico de sueño'],
  [2, 'EEG infantil', 'Vídeo-EEG pediátrico'],
  [3, 'Electroneurografía', 'Conducción nerviosa motora'],
  [3, 'Electroneurografía', 'Conducción nerviosa sensitiva'],
  [3, 'Electroneurografía', 'Reflejos (H, F, parpadeo)'],
  [3, 'Electromiografía', 'EMG con aguja'],
  [3, 'Electromiografía', 'Estimulación repetitiva'],
  [3, 'Electromiografía', 'EMG de fibra única'],
  [4, 'Potenciales evocados', 'PEV (visuales)'],
  [4, 'Potenciales evocados', 'PEATC (auditivos de tronco)'],
  [4, 'Potenciales evocados', 'PESS (somatosensoriales)'],
  [4, 'Potenciales evocados', 'PEM (motores)'],
  [4, 'Monitorización intraoperatoria', 'Cirugía de columna'],
  [4, 'Monitorización intraoperatoria', 'Cirugía de fosa posterior'],
  [4, 'Monitorización intraoperatoria', 'Cirugía supratentorial / mapeo'],
  [4, 'Monitorización intraoperatoria', 'Cirugía vascular'],
  [4, 'Monitorización intraoperatoria', 'Otra cirugía']
];

/* ---------- Puesta en marcha (ejecútala una vez a mano) ---------- */

function preparar() {
  var libro = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(CABECERAS).forEach(function (nombre) {
    var hoja = libro.getSheetByName(nombre) || libro.insertSheet(nombre);
    if (hoja.getLastRow() === 0) {
      hoja.appendRow(CABECERAS[nombre]);
      hoja.setFrozenRows(1);
      hoja.getRange(1, 1, 1, CABECERAS[nombre].length).setFontWeight('bold');
    }
  });
  var catalogo = libro.getSheetByName('Catalogo');
  if (catalogo.getLastRow() === 1) {
    var filas = CATALOGO_INICIAL.map(function (f) { return [f[0], f[1], f[2], true]; });
    catalogo.getRange(2, 1, filas.length, 4).setValues(filas);
  }
  // Las fechas se guardan como texto (AAAA-MM-DD) para evitar líos de zona horaria.
  libro.getSheetByName('Registros').getRange('C:C').setNumberFormat('@');
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty('ADMIN_PIN')) props.setProperty('ADMIN_PIN', '0000');
  var hoja1 = libro.getSheetByName('Hoja 1') || libro.getSheetByName('Sheet1');
  if (hoja1 && hoja1.getLastRow() === 0 && libro.getSheets().length > 1) libro.deleteSheet(hoja1);
}

/* ---------- Entrada de peticiones ---------- */

function doGet() {
  return json({ ok: true, mensaje: 'Servidor del registro de residentes en marcha.' });
}

function doPost(e) {
  try {
    var p = JSON.parse(e.postData.contents);
    var sesion = autenticar(p.usuario, p.pin);
    var datos = p.datos || {};
    switch (p.accion) {
      case 'entrar': return json({ ok: true, sesion: sesion });
      case 'cargar': return json({ ok: true, sesion: sesion, datos: cargar(sesion) });
      case 'anadirRegistro': return json({ ok: true, registro: anadirRegistro(sesion, datos) });
      case 'borrarRegistro': borrarRegistro(sesion, datos.id); return json({ ok: true });
      case 'guardarResidente': soloTutora(sesion); return json({ ok: true, residente: guardarResidente(datos) });
      default: throw new Error('Acción desconocida.');
    }
  } catch (err) {
    return json({ ok: false, error: err.message });
  }
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* ---------- Acceso ---------- */

function autenticar(usuario, pin) {
  usuario = String(usuario || '').trim().toLowerCase();
  pin = String(pin || '').trim();
  if (!usuario || !pin) throw new Error('Escribe usuario y PIN.');
  if (usuario === 'tutora') {
    if (pin === PropertiesService.getScriptProperties().getProperty('ADMIN_PIN')) return { rol: 'tutora' };
    throw new Error('Usuario o PIN incorrectos.');
  }
  var r = filas('Residentes').filter(function (x) {
    return String(x.alias).trim().toLowerCase() === usuario && String(x.pin).trim() === pin && esVerdad(x.activo);
  })[0];
  if (!r) throw new Error('Usuario o PIN incorrectos.');
  return { rol: 'residente', residente: publicoResidente(r) };
}

function soloTutora(sesion) {
  if (sesion.rol !== 'tutora') throw new Error('Solo la tutora puede hacer esto.');
}

/* ---------- Acciones ---------- */

function cargar(sesion) {
  var catalogo = filas('Catalogo')
    .filter(function (x) { return esVerdad(x.activo) && x.prueba; })
    .map(function (x) { return { nivel: Number(x.nivel), area: String(x.area), prueba: String(x.prueba) }; });
  var residentes = filas('Residentes').map(publicoResidente);
  var registros = filas('Registros').map(publicoRegistro);
  if (sesion.rol !== 'tutora') {
    var id = sesion.residente.id;
    residentes = residentes.filter(function (r) { return r.id === id; });
    registros = registros.filter(function (r) { return r.residente_id === id; });
  }
  return { catalogo: catalogo, residentes: residentes, registros: registros, mesInicioCurso: MES_INICIO_CURSO };
}

function anadirRegistro(sesion, d) {
  var residenteId = sesion.rol === 'tutora' ? String(d.residente_id || '') : sesion.residente.id;
  var residente = filas('Residentes').filter(function (r) { return String(r.id) === residenteId; })[0];
  if (!residente) throw new Error('Residente no encontrado.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.fecha || '')) throw new Error('Fecha no válida.');
  if (!d.area || !d.prueba) throw new Error('Elige área y prueba.');
  if (['realizada', 'informada', 'ambas'].indexOf(d.participacion) < 0) throw new Error('Indica si la realizaste, la informaste o ambas.');
  var cantidad = Math.max(1, Math.min(50, parseInt(d.cantidad, 10) || 1));
  var reg = {
    id: Utilities.getUuid(),
    creado: new Date().toISOString(),
    fecha: d.fecha,
    residente_id: residenteId,
    nivel: nivelEn(Number(residente.anio_inicio), d.fecha),
    area: String(d.area).slice(0, 80),
    prueba: String(d.prueba).slice(0, 120),
    participacion: d.participacion,
    cantidad: cantidad,
    nota: String(d.nota || '').slice(0, 200)
  };
  var bloqueo = LockService.getScriptLock();
  bloqueo.waitLock(10000);
  try {
    hoja('Registros').appendRow(CABECERAS.Registros.map(function (c) { return reg[c]; }));
  } finally { bloqueo.releaseLock(); }
  return reg;
}

function borrarRegistro(sesion, id) {
  var h = hoja('Registros');
  var valores = h.getDataRange().getValues();
  for (var i = 1; i < valores.length; i++) {
    if (String(valores[i][0]) === String(id)) {
      if (sesion.rol !== 'tutora' && String(valores[i][3]) !== sesion.residente.id) throw new Error('No puedes borrar registros de otra persona.');
      h.deleteRow(i + 1);
      return;
    }
  }
  throw new Error('Registro no encontrado.');
}

function guardarResidente(d) {
  var alias = String(d.alias || '').trim();
  var anio = parseInt(d.anio_inicio, 10);
  if (!alias) throw new Error('Pon un alias (sin nombre real).');
  if (alias.toLowerCase() === 'tutora') throw new Error('Ese alias está reservado.');
  if (!(anio > 2000 && anio < 2100)) throw new Error('Año de inicio no válido.');
  var h = hoja('Residentes');
  var valores = h.getDataRange().getValues();
  var fila = -1;
  for (var i = 1; i < valores.length; i++) {
    if (d.id && String(valores[i][0]) === String(d.id)) fila = i;
    else if (String(valores[i][1]).trim().toLowerCase() === alias.toLowerCase()) throw new Error('Ya existe un residente con ese alias.');
  }
  var pin = String(d.pin || '').trim();
  if (fila < 0 && !/^\d{4,8}$/.test(pin)) throw new Error('El PIN debe tener entre 4 y 8 cifras.');
  if (fila >= 0 && pin && !/^\d{4,8}$/.test(pin)) throw new Error('El PIN debe tener entre 4 y 8 cifras.');
  var r = {
    id: fila >= 0 ? String(valores[fila][0]) : Utilities.getUuid().slice(0, 8),
    alias: alias,
    anio_inicio: anio,
    pin: pin || (fila >= 0 ? String(valores[fila][3]) : ''),
    activo: d.activo !== false
  };
  var fil = [[r.id, r.alias, r.anio_inicio, r.pin, r.activo]];
  if (fila >= 0) h.getRange(fila + 1, 1, 1, 5).setValues(fil);
  else { h.appendRow(fil[0]); h.getRange(h.getLastRow(), 4).setNumberFormat('@').setValue(r.pin); }
  return publicoResidente(r);
}

/* ---------- Utilidades ---------- */

function hoja(nombre) {
  var h = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(nombre);
  if (!h) throw new Error('Falta la pestaña "' + nombre + '". Ejecuta la función preparar.');
  return h;
}

function filas(nombre) {
  var v = hoja(nombre).getDataRange().getValues();
  var cab = v.shift();
  return v.filter(function (f) { return f.join('') !== ''; }).map(function (f) {
    var o = {};
    cab.forEach(function (c, i) { o[c] = f[i]; });
    return o;
  });
}

function publicoResidente(r) {
  return { id: String(r.id), alias: String(r.alias), anio_inicio: Number(r.anio_inicio), activo: esVerdad(r.activo) };
}

function publicoRegistro(r) {
  var fecha = r.fecha instanceof Date
    ? Utilities.formatDate(r.fecha, Session.getScriptTimeZone(), 'yyyy-MM-dd')
    : String(r.fecha);
  return {
    id: String(r.id), fecha: fecha, residente_id: String(r.residente_id), nivel: Number(r.nivel),
    area: String(r.area), prueba: String(r.prueba), participacion: String(r.participacion),
    cantidad: Number(r.cantidad) || 1, nota: String(r.nota || '')
  };
}

function esVerdad(v) {
  return v === true || String(v).toLowerCase() === 'true' || String(v).toLowerCase() === 'verdadero' || v === 1;
}

function nivelEn(anioInicio, fechaTxt) {
  var a = Number(fechaTxt.slice(0, 4)), m = Number(fechaTxt.slice(5, 7));
  var curso = m >= MES_INICIO_CURSO ? a : a - 1;
  return curso - anioInicio + 1;
}
