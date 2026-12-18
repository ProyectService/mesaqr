/***********************************************************************
 *  MesaQR · Pedidos por QR para restaurantes (versión Google Apps Script)
 *  Pega TODO este archivo en un proyecto nuevo de script.google.com,
 *  guarda e implementa como "Aplicación web". No hay que tocar nada más.
 ***********************************************************************/

var VERSION_MESAQR = '1.0';

/* ====================== Entrada de la aplicación web ====================== */

function doGet(e) {
  var p = (e && e.parameter) || {};
  var urlApp = ScriptApp.getService().getUrl();
  try { if (urlApp && /\/exec$/.test(urlApp) && props_().getProperty('URL_APP') !== urlApp) props_().setProperty('URL_APP', urlApp); } catch (err) {}
  var boot = {
    url: urlApp,
    r: String(p.r || ''),
    mesa: String(p.mesa || ''),
    p: String(p.p || '')
  };
  var bootTxt = JSON.stringify(boot).replace(/</g, '\\u003c');
  var html = HTML_APP.replace('"__BOOT__"', function () { return bootTxt; });
  return HtmlService.createHtmlOutput(html)
    .setTitle('MesaQR')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/* ============ Menú "MesaQR" en la barra de la hoja de cálculo ============ */

function onOpen() {
  SpreadsheetApp.getUi().createMenu('MesaQR')
    .addItem('🔗 Ver mis enlaces y PIN', 'verEnlaces')
    .addItem('🏠 Abrir mi panel de dueño', 'abrirPanel')
    .addSeparator()
    .addItem('⚙ Corregir la dirección de mi app', 'guardarDireccion')
    .addToUi();
}

/* La dirección buena es la que termina en /exec. Se guarda sola cuando alguien abre la app.
   (Fuera de la app, Google a veces da la dirección de prueba /dev, que no sirve para clientes.) */
function urlApp_() {
  var u = props_().getProperty('URL_APP') || '';
  if (!/\/exec$/.test(u)) {
    var g = '';
    try { g = ScriptApp.getService().getUrl() || ''; } catch (e) {}
    u = /\/exec$/.test(g) ? g : '';
  }
  return u;
}

function guardarDireccion() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt('Dirección de MesaQR', 'Pega la dirección de tu aplicación web (la que termina en /exec). La encuentras en Apps Script → Implementar → Gestionar implementaciones.', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var u = String(r.getResponseText() || '').trim().replace(/\?.*$/, '');
  if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(u)) { ui.alert('Esa dirección no termina en /exec. Revisa y vuelve a intentar.'); return; }
  props_().setProperty('URL_APP', u);
  ui.alert('¡Listo! Ya puedes usar "Ver mis enlaces y PIN".');
}

function htmlEsc_(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
}

function verEnlaces() {
  var url = urlApp_();
  var css = '<style>body{font:14px Arial,sans-serif;color:#1c140f;margin:0}h2{font-size:18px;margin:16px 0 6px}h3{font-size:15px;margin:14px 0 4px}' +
    '.f{display:flex;gap:6px;margin:4px 0}.f input{flex:1;padding:7px;border:1px solid #ddd;border-radius:6px;font-size:13px}' +
    'button,a.b{background:#ea580c;color:#fff;border:0;border-radius:6px;padding:7px 12px;font-weight:bold;cursor:pointer;text-decoration:none;font-size:13px}' +
    '.c{border:1px solid #eee;border-radius:10px;padding:10px 12px;margin:10px 0}.m{color:#6f625a;font-size:12px}.pin{font-size:18px;font-weight:bold;margin-right:16px}' +
    'details summary{cursor:pointer;color:#c2410c;font-weight:bold;margin-top:8px}.warn{background:#fef3c7;padding:10px;border-radius:8px}</style>';
  var fila = function (etiqueta, enlace) {
    return '<div class="m">' + htmlEsc_(etiqueta) + '</div><div class="f"><input readonly value="' + htmlEsc_(enlace) + '" onclick="this.select()">' +
      '<button onclick="cp(this)">Copiar</button><a class="b" href="' + htmlEsc_(enlace) + '" target="_blank">Abrir</a></div>';
  };
  var h = css;
  if (!url) {
    h += '<p class="warn">Todavía no tengo la dirección de tu app. Abre una vez la dirección que termina en <b>/exec</b> (la de tu panel de dueño) y vuelve aquí. ' +
      'O usa el menú <b>MesaQR → Corregir la dirección de mi app</b> y pégala ahí.</p>';
  } else {
    h += '<p class="warn" style="margin-top:0">Si al abrir un enlace Google dice <b>"No se pudo abrir el archivo"</b>, es porque Chrome tiene varias cuentas abiertas. Toca <b>Copiar</b> y pega el enlace en una ventana de incógnito (Ctrl+Shift+N).</p>' +
      '<h2>Tu panel de dueño</h2>' + fila('Aquí creas y ves todos tus restaurantes (entras con tu clave de dueño)', url);
    var lista = restaurantes_();
    if (!lista.length) h += '<p class="m">Todavía no tienes restaurantes. Créalos desde tu panel de dueño.</p>';
    lista.slice().reverse().forEach(function (r) {
      var rid = String(r.id);
      var activo = r.activo === true || r.activo === 'TRUE';
      h += '<div class="c"><h3>' + htmlEsc_(r.nombre) + (activo ? '' : ' (desactivado)') + '</h3>' +
        fila('Enlace del restaurante: administrador, cocina y meseros', url + '?r=' + rid) +
        '<div style="margin-top:6px"><span class="m">PIN administrador</span> <span class="pin">' + htmlEsc_(r.pinAdmin) + '</span>' +
        '<span class="m">PIN general del personal</span> <span class="pin">' + htmlEsc_(r.pinPersonal) + '</span></div>';
      try {
        var pers = filas_(libroRest_(rid).getSheetByName('Personal')).filter(function (p) { return p.activo !== false && String(p.activo).toUpperCase() !== 'FALSE'; });
        if (pers.length) h += '<div class="m" style="margin-top:6px">PIN de cada persona: ' + pers.map(function (p) { return '<b>' + htmlEsc_(p.nombre) + '</b> ' + htmlEsc_(p.pin); }).join(' · ') + '</div>';
        var mesas = filas_(libroRest_(rid).getSheetByName('Mesas'));
        if (mesas.length) h += '<details><summary>Enlaces de las mesas (' + mesas.length + ')</summary>' +
          mesas.map(function (m) { return fila(String(m.nombre), url + '?r=' + rid + '&mesa=' + m.id); }).join('') + '</details>';
      } catch (e) {}
      h += '</div>';
    });
  }
  h += '<script>function cp(b){var i=b.parentNode.querySelector("input");i.select();try{document.execCommand("copy");b.textContent="¡Copiado!";setTimeout(function(){b.textContent="Copiar"},1500)}catch(e){}}</script>';
  SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutput(h).setWidth(720).setHeight(560), 'Mis enlaces de MesaQR');
}

function abrirPanel() {
  var url = urlApp_();
  var h = url
    ? '<div style="font:15px Arial,sans-serif;text-align:center;padding:10px"><p>Toca el botón para abrir tu panel en otra pestaña.</p>' +
      '<a href="' + htmlEsc_(url) + '" target="_blank" onclick="setTimeout(function(){google.script.host.close()},500)" style="display:inline-block;background:#ea580c;color:#fff;padding:12px 22px;border-radius:8px;font-weight:bold;text-decoration:none">Abrir mi panel</a></div>'
    : '<p style="font:14px Arial">Todavía no tengo la dirección de tu app. Usa el menú MesaQR → Corregir la dirección de mi app y pega la dirección que termina en /exec.</p>';
  SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutput(h).setWidth(360).setHeight(160), 'MesaQR');
}

/** Único punto de entrada para el navegador (google.script.run.api). */
function api(accion, d) {
  d = d || {};
  try {
    var f = ACCIONES[accion];
    if (!f) throw new Error('Acción desconocida');
    return { ok: true, data: f(d) };
  } catch (err) {
    var m = String(err && err.message || err);
    if (/permiso|permission|autoriz|authoriz/i.test(m))
      m += ' (Abre el editor de Apps Script, elige la función "instalar" y toca Ejecutar. Después abre esta página en una ventana de incógnito.)';
    return { ok: false, error: m };
  }
}

/** Ejecútalo una vez desde el editor (elige "instalar" y toca Ejecutar):
 *  pide los permisos y prepara la hoja de cálculo donde se guarda todo. */
function instalar() {
  var ss = hojaControl_();
  try { onOpen(); } catch (e) {}
  Logger.log('LISTO. MesaQR quedó instalado en la hoja "' + ss.getName() + '".');
  Logger.log('Ahora toca Implementar > Nueva implementación.');
}

/* ============================ Utilidades ============================ */

var TZ = 'America/El_Salvador';
var ESTADOS = ['nuevo', 'preparando', 'listo', 'entregado'];
var TIPOS_LLAMADA = { mesero: 1, cuenta: 1, tomar_pedido: 1 };

function props_() { return PropertiesService.getScriptProperties(); }
function uid_() { return Utilities.getUuid().replace(/-/g, '').slice(0, 12); }
function hoy_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function txt_(v, max) {
  var s = String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max || 200);
  if (/^[=+\-@]/.test(s)) s = "'" + s; // evita fórmulas en la hoja
  return s;
}
function num_(v) { var n = Number(v); return isFinite(n) ? n : 0; }
function pin_() { return String(Math.floor(1000 + Math.random() * 9000)); }
function hash_(s) {
  var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'mesaqr:' + s);
  return b.map(function (x) { return ('0' + (x & 255).toString(16)).slice(-2); }).join('');
}
function conLock_(fn) {
  var l = LockService.getScriptLock();
  l.waitLock(20000);
  try { return fn(); } finally { l.releaseLock(); }
}

/* Lee una hoja como lista de objetos usando la fila 1 como encabezados. */
function filas_(sh, desde) {
  var last = sh.getLastRow();
  if (last < 2) return [];
  var start = Math.max(2, desde ? last - desde + 1 : 2);
  var cols = sh.getLastColumn();
  var head = sh.getRange(1, 1, 1, cols).getValues()[0];
  var vals = sh.getRange(start, 1, last - start + 1, cols).getValues();
  return vals.map(function (r, i) {
    var o = { _fila: start + i };
    head.forEach(function (h, j) { o[h] = r[j]; });
    return o;
  });
}
function buscarFila_(sh, id) {
  var last = sh.getLastRow();
  if (last < 2) return 0;
  var ids = sh.getRange(2, 1, last - 1, 1).getValues();
  for (var i = ids.length - 1; i >= 0; i--) if (String(ids[i][0]) === String(id)) return i + 2;
  return 0;
}
/* Agrega una fila usando los nombres de columna (y crea columnas que falten). */
function agregar_(sh, nombre, obj) {
  var head = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0];
  COLS[nombre].forEach(function (c) {
    if (head.indexOf(c) < 0) { sh.getRange(1, head.length + 1).setValue(c).setFontWeight('bold'); head.push(c); }
  });
  sh.appendRow(head.map(function (h) { return obj[h] === undefined ? '' : obj[h]; }));
}
function setCol_(sh, fila, nombreCol, valor) {
  var head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  var c = head.indexOf(nombreCol);
  if (c < 0) { c = head.length; sh.getRange(1, c + 1).setValue(nombreCol).setFontWeight('bold'); }
  sh.getRange(fila, c + 1).setValue(valor);
}

/* =================== Hoja de control (tus restaurantes) =================== */

var COLS_REST = ['id', 'nombre', 'hojaId', 'pinAdmin', 'pinPersonal', 'activo', 'creado'];

/* Todo se guarda en la hoja de cálculo donde está pegado este código. */
function libro_() {
  var ss = null;
  try { ss = SpreadsheetApp.getActiveSpreadsheet(); } catch (e) {}
  var id = props_().getProperty('LIBRO_ID');
  if (ss) {
    if (id !== ss.getId()) props_().setProperty('LIBRO_ID', ss.getId());
    return ss;
  }
  if (id) return SpreadsheetApp.openById(id);
  throw new Error('MesaQR debe estar pegado dentro de una hoja de cálculo (Extensiones > Apps Script) y hay que ejecutar "instalar" una vez.');
}

function hojaControl_() {
  var ss = libro_();
  if (!ss.getSheetByName('Restaurantes')) {
    conLock_(function () {
      if (ss.getSheetByName('Restaurantes')) return;
      var hojas = ss.getSheets();
      var sh = (hojas.length === 1 && hojas[0].getLastRow() === 0) ? hojas[0] : ss.insertSheet();
      sh.setName('Restaurantes');
      sh.getRange(1, 1, 1, COLS_REST.length).setValues([COLS_REST]).setFontWeight('bold');
      sh.setFrozenRows(1);
    });
  }
  return ss;
}

function restaurantes_() {
  return filas_(hojaControl_().getSheetByName('Restaurantes'));
}

function restaurante_(rid) {
  var c = CacheService.getScriptCache();
  var k = 'rest_' + rid;
  var hit = c.get(k);
  if (hit) return JSON.parse(hit);
  var r = restaurantes_().filter(function (x) { return String(x.id) === String(rid); })[0];
  if (!r) throw new Error('Este enlace no corresponde a ningún restaurante.');
  var o = { id: String(r.id), nombre: String(r.nombre), hojaId: String(r.hojaId),
    pinAdmin: String(r.pinAdmin), pinPersonal: String(r.pinPersonal), activo: r.activo === true || r.activo === 'TRUE' || r.activo === 'SI' };
  c.put(k, JSON.stringify(o), 300);
  return o;
}
function logo_(rid) {
  var c = CacheService.getScriptCache(), k = 'logo_' + rid, hit = c.get(k);
  if (hit !== null) return hit;
  var r = restaurantes_().filter(function (x) { return String(x.id) === String(rid); })[0];
  var l = r && r.logo ? String(r.logo) : '';
  try { c.put(k, l, 3600); } catch (e) {}
  return l;
}
function olvidarRest_(rid) { CacheService.getScriptCache().remove('rest_' + rid); }

/* Cada restaurante tiene sus pestañas: "<id> Menu", "<id> Mesas", "<id> Pedidos"... */
function libroRest_(rid) {
  var libro = libro_();
  return {
    getSheetByName: function (n) {
      var nombre = rid + ' ' + n;
      var sh = libro.getSheetByName(nombre);
      if (!sh && COLS[n]) {
        sh = libro.insertSheet(nombre);
        sh.getRange(1, 1, 1, COLS[n].length).setValues([COLS[n]]).setFontWeight('bold');
        sh.setFrozenRows(1);
      }
      return sh;
    },
    getUrl: function () {
      var sh = libro.getSheetByName(rid + ' Menu');
      return libro.getUrl() + (sh ? '#gid=' + sh.getSheetId() : '');
    }
  };
}
function ss_(rid) {
  var r = restaurante_(rid);
  if (!r.activo) throw new Error('Este restaurante está desactivado. Contacta a MesaQR.');
  return libroRest_(rid);
}

/* Contador de cambios para que cocina y meseros sólo descarguen si hay algo nuevo */
function marcarCambio_(rid) { CacheService.getScriptCache().put('ver_' + rid, String(Date.now()), 21600); }
function versionDe_(rid) {
  var c = CacheService.getScriptCache(), v = c.get('ver_' + rid);
  if (!v) { v = String(Date.now()); c.put('ver_' + rid, v, 21600); }
  return v;
}

/* ===================== Crear la hoja de un restaurante ===================== */

var COLS = {
  Menu: ['id', 'categoria', 'nombre', 'descripcion', 'precio', 'disponible', 'foto', 'orden'],
  Mesas: ['id', 'nombre', 'activa'],
  Pedidos: ['id', 'numero', 'dia', 'fecha', 'mesaId', 'mesa', 'cliente', 'notas', 'productos', 'total', 'estado', 'cobrado', 'tipo', 'cuenta', 'mesero', 'cobradoPor', 'tomadoPor'],
  Llamadas: ['id', 'fecha', 'mesaId', 'mesa', 'tipo', 'estado', 'detalle', 'atendio', 'atendidaEn'],
  Personal: ['id', 'nombre', 'rol', 'pin', 'activo']
};

var MENU_EJEMPLO = [
  ['Pupusas', 'Pupusa revuelta', 'Chicharrón, frijol y queso', 0.75],
  ['Pupusas', 'Pupusa de queso con loroco', 'Queso fresco con loroco', 0.80],
  ['Pupusas', 'Pupusa de frijol con queso', 'Frijol molido y queso', 0.70],
  ['Platos', 'Yuca frita con chicharrón', 'Con curtido y salsa', 2.50],
  ['Platos', 'Desayuno típico', 'Huevos, frijoles, plátano, queso y crema', 3.50],
  ['Bebidas', 'Horchata', 'Vaso de 16 oz', 1.00],
  ['Bebidas', 'Café de olla', 'Taza', 0.90],
  ['Bebidas', 'Gaseosa', 'Lata 355 ml', 1.00],
  ['Postres', 'Quesadilla salvadoreña', 'Porción', 1.25]
];

function crearHojaRestaurante_(rid, mesas) {
  var ss = libroRest_(rid);
  Object.keys(COLS).forEach(function (n) { ss.getSheetByName(n); });
  var menu = MENU_EJEMPLO.map(function (m, i) { return [uid_(), m[0], m[1], m[2], m[3], true, '', i + 1]; });
  ss.getSheetByName('Menu').getRange(2, 1, menu.length, menu[0].length).setValues(menu);
  var nm = Math.max(1, Math.min(100, mesas || 6)), filasMesas = [];
  for (var i = 1; i <= nm; i++) filasMesas.push([uid_(), 'Mesa ' + i, true]);
  ss.getSheetByName('Mesas').getRange(2, 1, filasMesas.length, 3).setValues(filasMesas);
  ss.getSheetByName('Pedidos').getRange('D:D').setNumberFormat('0');
  ss.getSheetByName('Llamadas').getRange('B:B').setNumberFormat('0');
  return libro_().getId();
}

/* ============================ Seguridad ============================ */

function esDueno_(d) {
  var h = props_().getProperty('CLAVE_DUENO');
  return !!h && !!d.clave && hash_(String(d.clave)) === h;
}
function exigirDueno_(d) { if (!esDueno_(d)) throw new Error('Clave de dueño incorrecta.'); }

/* Personal con PIN propio (meseros y cocina) */
function hojaPersonal_(ss) { return ss.getSheetByName('Personal'); }
function personal_(rid) {
  var c = CacheService.getScriptCache(), k = 'pers_' + rid, hit = c.get(k);
  if (hit) return JSON.parse(hit);
  var l = filas_(hojaPersonal_(ss_(rid))).map(function (p) {
    return { id: String(p.id), nombre: String(p.nombre), rol: String(p.rol || 'mesero'), pin: String(p.pin),
      activo: p.activo !== false && String(p.activo).toUpperCase() !== 'FALSE' };
  });
  c.put(k, JSON.stringify(l), 600);
  return l;
}
function pinLibre_(rid) {
  var r = restaurante_(rid), usados = {};
  usados[r.pinAdmin] = 1; usados[r.pinPersonal] = 1;
  personal_(rid).forEach(function (p) { usados[p.pin] = 1; });
  for (var i = 0; i < 200; i++) { var p = pin_(); if (!usados[p]) return p; }
  throw new Error('No se pudo crear un PIN, intenta de nuevo.');
}

/** Devuelve { rol: 'admin' | 'personal', nombre, id } o lanza error */
function auth_(d) {
  var r = restaurante_(d.r);
  var pin = String(d.pin || '');
  if (!pin) throw new Error('PIN incorrecto.');
  if (pin === r.pinAdmin) return { rol: 'admin', nombre: 'Administrador', id: '' };
  if (pin === r.pinPersonal) return { rol: 'personal', nombre: '', id: '' };
  var p = personal_(d.r).filter(function (x) { return x.activo && x.pin === pin; })[0];
  if (p) return { rol: 'personal', nombre: p.nombre, id: p.id, tipo: p.rol };
  throw new Error('PIN incorrecto.');
}
function rol_(d) { return auth_(d).rol; }
function exigirAdmin_(d) { if (rol_(d) !== 'admin') throw new Error('Sólo el administrador puede hacer esto.'); }

/* ============================ Acciones ============================ */

var ACCIONES = {

  /* ---------- Panel del dueño de MesaQR (tú) ---------- */
  estadoDueno: function (d) {
    return { tieneClave: !!props_().getProperty('CLAVE_DUENO') };
  },
  crearClave: function (d) {
    return conLock_(function () {
      if (props_().getProperty('CLAVE_DUENO')) throw new Error('La clave ya existe.');
      var c = String(d.clave || '');
      if (c.length < 6) throw new Error('Usa al menos 6 caracteres.');
      hojaControl_();
      props_().setProperty('CLAVE_DUENO', hash_(c));
      return true;
    });
  },
  listarRestaurantes: function (d) {
    exigirDueno_(d);
    var ctrl = hojaControl_();
    return {
      control: ctrl.getUrl(),
      lista: restaurantes_().map(function (r) {
        return { id: String(r.id), nombre: String(r.nombre), pinAdmin: String(r.pinAdmin), pinPersonal: String(r.pinPersonal),
          activo: r.activo === true || r.activo === 'TRUE', hoja: libroRest_(String(r.id)).getUrl(),
          creado: r.creado ? Utilities.formatDate(new Date(r.creado), TZ, 'dd/MM/yyyy') : '' };
      })
    };
  },
  resumenGlobal: function (d) {
    exigirDueno_(d);
    var ini = new Date(); ini.setHours(0, 0, 0, 0);
    var hoy = ini.getTime();
    var mes = new Date(ini.getFullYear(), ini.getMonth(), 1).getTime();
    return restaurantes_().filter(function (r) { return r.activo === true || r.activo === 'TRUE'; }).map(function (r) {
      var o = { id: String(r.id), nombre: String(r.nombre), hoyN: 0, hoyV: 0, mesN: 0, mesV: 0, ultimo: 0 };
      try {
        filas_(libroRest_(String(r.id)).getSheetByName('Pedidos')).forEach(function (f) {
          var t = num_(f.fecha), v = num_(f.total);
          if (t > o.ultimo) o.ultimo = t;
          if (t >= mes) { o.mesN++; o.mesV += v; }
          if (t >= hoy) { o.hoyN++; o.hoyV += v; }
        });
      } catch (e) { o.error = true; }
      return o;
    });
  },
  crearRestaurante: function (d) {
    exigirDueno_(d);
    var nombre = txt_(d.nombre, 80);
    if (!nombre) throw new Error('Escribe el nombre del restaurante.');
    var id = uid_().slice(0, 6);
    var hojaId = crearHojaRestaurante_(id, num_(d.mesas));
    var fila = [id, nombre, hojaId, pin_(), pin_(), true, new Date()];
    conLock_(function () { hojaControl_().getSheetByName('Restaurantes').appendRow(fila); });
    return { id: id };
  },
  editarRestaurante: function (d) {
    exigirDueno_(d);
    var sh = hojaControl_().getSheetByName('Restaurantes');
    var f = buscarFila_(sh, d.id);
    if (!f) throw new Error('No encontrado');
    if (d.nombre != null) setCol_(sh, f, 'nombre', txt_(d.nombre, 80));
    if (d.activo != null) setCol_(sh, f, 'activo', !!d.activo);
    if (d.nuevosPins) { setCol_(sh, f, 'pinAdmin', pin_()); setCol_(sh, f, 'pinPersonal', pin_()); }
    olvidarRest_(d.id);
    return true;
  },

  /* ---------- Cliente en la mesa (sin PIN) ---------- */
  menuMesa: function (d) {
    var r = restaurante_(d.r);
    var ss = ss_(d.r);
    var mesa = filas_(ss.getSheetByName('Mesas')).filter(function (m) { return String(m.id) === String(d.mesa); })[0];
    if (!mesa || mesa.activa === false) throw new Error('Este QR ya no es válido. Pide ayuda al mesero.');
    var menu = leerMenu_(ss).filter(function (m) { return m.disponible; });
    return { restaurante: r.nombre, logo: logo_(d.r), mesa: String(mesa.nombre), menu: menu, pedidos: pedidosMesa_(ss, d.mesa) };
  },
  misPedidos: function (d) {
    return pedidosMesa_(ss_(d.r), d.mesa);
  },
  pedir: function (d) { return crearPedido_(d, ''); },
  pedirMesero: function (d) {
    var quien = auth_(d);
    var res = crearPedido_(d, quien.nombre || (quien.rol === 'admin' ? 'Administrador' : 'Personal'));
    // Si la mesa estaba llamando al mesero, queda atendida por quien tomó el pedido
    var sh = ss_(d.r).getSheetByName('Llamadas');
    conLock_(function () {
      filas_(sh, 150).forEach(function (c) {
        if (String(c.mesaId) === String(d.mesa) && c.estado === 'pendiente' && (c.tipo === 'mesero' || c.tipo === 'tomar_pedido')) {
          setCol_(sh, c._fila, 'estado', 'atendida');
          setCol_(sh, c._fila, 'atendidaEn', Date.now());
          if (quien.nombre) setCol_(sh, c._fila, 'atendio', quien.nombre);
        }
      });
    });
    marcarCambio_(d.r);
    return res;
  },
  menuPersonal: function (d) {
    auth_(d);
    var ss = ss_(d.r);
    return { menu: leerMenu_(ss).filter(function (m) { return m.disponible; }),
      mesas: filas_(ss.getSheetByName('Mesas')).filter(function (m) { return m.activa !== false && String(m.activa).toUpperCase() !== 'FALSE'; })
        .map(function (m) { return { id: String(m.id), nombre: String(m.nombre) }; }) };
  },
  guardarLogo: function (d) {
    exigirAdmin_(d);
    var logo = String(d.logo || '');
    if (logo && !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(logo)) throw new Error('La imagen no es válida.');
    if (logo.length > 45000) throw new Error('La imagen es muy grande. Prueba con otra más sencilla.');
    var sh = hojaControl_().getSheetByName('Restaurantes');
    var f = buscarFila_(sh, d.r);
    if (!f) throw new Error('No encontrado');
    setCol_(sh, f, 'logo', logo);
    CacheService.getScriptCache().remove('logo_' + d.r);
    return true;
  },
  llamar: function (d) {
    if (!TIPOS_LLAMADA[d.tipo]) throw new Error('Tipo no válido');
    var ss = ss_(d.r);
    var mesa = filas_(ss.getSheetByName('Mesas')).filter(function (m) { return String(m.id) === String(d.mesa); })[0];
    if (!mesa) throw new Error('Mesa no válida.');
    var detalle = d.tipo === 'cuenta' ? (d.detalle === 'separada' ? 'separada' : 'junta') : '';
    var sh = ss.getSheetByName('Llamadas');
    conLock_(function () {
      var prev = filas_(sh, 100).filter(function (c) { return String(c.mesaId) === String(mesa.id) && c.tipo === d.tipo && c.estado === 'pendiente'; })[0];
      if (prev) setCol_(sh, prev._fila, 'detalle', detalle);
      else agregar_(sh, 'Llamadas', { id: uid_(), fecha: Date.now(), mesaId: String(mesa.id), mesa: String(mesa.nombre), tipo: d.tipo, estado: 'pendiente', detalle: detalle });
    });
    marcarCambio_(d.r);
    return true;
  },

  /* ---------- Personal: cocina y meseros (PIN) ---------- */
  entrar: function (d) {
    var r = restaurante_(d.r);
    var a = auth_(d);
    return { rol: a.rol, nombre: a.nombre, tipo: a.tipo || '', restaurante: r.nombre, logo: logo_(d.r) };
  },
  tablero: function (d) {
    rol_(d);
    var v = versionDe_(d.r);
    if (d.version && d.version === v) return { igual: true, version: v };
    var ss = ss_(d.r);
    var pedidos = filas_(ss.getSheetByName('Pedidos'), 400).map(pedidoObj_)
      .filter(function (o) { return o.estado !== 'entregado' || !o.cobrado; });
    var llamadas = filas_(ss.getSheetByName('Llamadas'), 150)
      .filter(function (c) { return c.estado === 'pendiente'; })
      .map(function (c) { return { id: String(c.id), t: num_(c.fecha), mesa: String(c.mesa), tipo: String(c.tipo), detalle: String(c.detalle || '') }; });
    return { version: v, pedidos: pedidos, llamadas: llamadas };
  },
  mover: function (d) {
    var quien = auth_(d);
    if (ESTADOS.indexOf(d.estado) < 0) throw new Error('Estado no válido');
    var sh = ss_(d.r).getSheetByName('Pedidos');
    var f = buscarFila_(sh, d.id);
    if (!f) throw new Error('Pedido no encontrado');
    setCol_(sh, f, 'estado', d.estado);
    if (d.estado === 'entregado' && quien.nombre) setCol_(sh, f, 'mesero', quien.nombre);
    marcarCambio_(d.r);
    return true;
  },
  atender: function (d) {
    var quien = auth_(d);
    var sh = ss_(d.r).getSheetByName('Llamadas');
    var f = buscarFila_(sh, d.id);
    if (f) { setCol_(sh, f, 'estado', 'atendida'); setCol_(sh, f, 'atendidaEn', Date.now()); if (quien.nombre) setCol_(sh, f, 'atendio', quien.nombre); }
    marcarCambio_(d.r);
    return true;
  },
  cobrar: function (d) {
    var quien = auth_(d);
    var sh = ss_(d.r).getSheetByName('Pedidos');
    conLock_(function () {
      filas_(sh, 400).forEach(function (o) {
        var esCuenta = d.cuenta == null || String(o.cuenta || '') === String(d.cuenta);
        if (String(o.mesa) === String(d.mesa) && esCuenta && o.cobrado !== true && o.cobrado !== 'TRUE') {
          setCol_(sh, o._fila, 'cobrado', true);
          if (quien.nombre) setCol_(sh, o._fila, 'cobradoPor', quien.nombre);
          if (quien.nombre && !o.mesero) setCol_(sh, o._fila, 'mesero', quien.nombre);
          if (o.estado !== 'entregado') setCol_(sh, o._fila, 'estado', 'entregado');
        }
      });
    });
    marcarCambio_(d.r);
    return true;
  },

  /* ---------- Administrador del restaurante (PIN admin) ---------- */
  dashboard: function (d) {
    exigirAdmin_(d);
    var desde = num_(d.desde), hasta = num_(d.hasta);
    if (!desde || !hasta || hasta <= desde) throw new Error('Fechas no válidas');
    if (hasta - desde > 400 * 86400000) throw new Error('Elige un periodo de máximo un año.');
    var antes = desde - (hasta - desde);
    var ss = ss_(d.r);
    var todos = filas_(ss.getSheetByName('Pedidos')).map(pedidoObj_);
    var lista = todos.filter(function (o) { return o.t >= desde && o.t < hasta; });
    var prev = todos.filter(function (o) { return o.t >= antes && o.t < desde; });
    var cat = {};
    leerMenu_(ss).forEach(function (m) { cat[m.nombre] = m.categoria; });
    var atendidas = {};
    filas_(ss.getSheetByName('Llamadas')).forEach(function (c) {
      var t = num_(c.fecha);
      if (c.atendio && t >= desde && t < hasta) {
        var a = atendidas[c.atendio] = atendidas[c.atendio] || { n: 0, ms: 0, conTiempo: 0 };
        a.n++;
        var fin = num_(c.atendidaEn);
        if (fin > t && fin - t < 3 * 3600000) { a.ms += fin - t; a.conTiempo++; }
      }
    });
    return { atendidas: atendidas, pedidos: lista, anterior: { pedidos: prev.length, ventas: prev.reduce(function (a, o) { return a + o.total; }, 0) }, categorias: cat };
  },
  menuAdmin: function (d) {
    exigirAdmin_(d);
    var ss = ss_(d.r);
    return { menu: leerMenu_(ss), mesas: filas_(ss.getSheetByName('Mesas')).map(function (m) {
      return { id: String(m.id), nombre: String(m.nombre), activa: m.activa !== false && m.activa !== 'FALSE' }; }),
      hoja: ss.getUrl(), pinPersonal: restaurante_(d.r).pinPersonal, logo: logo_(d.r) };
  },
  guardarProducto: function (d) {
    exigirAdmin_(d);
    var p = d.producto || {};
    var nombre = txt_(p.nombre, 80);
    if (!nombre) throw new Error('El producto necesita un nombre.');
    var fila = [p.id || uid_(), txt_(p.categoria, 40) || 'General', nombre, txt_(p.descripcion, 160), Math.max(0, Math.round(num_(p.precio) * 100) / 100),
      p.disponible !== false, txt_(p.foto, 500), num_(p.orden)];
    var sh = ss_(d.r).getSheetByName('Menu');
    conLock_(function () {
      var f = p.id ? buscarFila_(sh, p.id) : 0;
      if (f) sh.getRange(f, 1, 1, fila.length).setValues([fila]);
      else { if (!fila[7]) fila[7] = sh.getLastRow(); sh.appendRow(fila); }
    });
    return true;
  },
  borrarProducto: function (d) {
    exigirAdmin_(d);
    var sh = ss_(d.r).getSheetByName('Menu');
    conLock_(function () { var f = buscarFila_(sh, d.id); if (f) sh.deleteRow(f); });
    return true;
  },
  guardarMesa: function (d) {
    exigirAdmin_(d);
    var sh = ss_(d.r).getSheetByName('Mesas');
    var nombre = txt_(d.nombre, 40);
    if (!nombre) throw new Error('Escribe el nombre de la mesa.');
    conLock_(function () {
      var f = d.id ? buscarFila_(sh, d.id) : 0;
      if (f) sh.getRange(f, 2, 1, 2).setValues([[nombre, d.activa !== false]]);
      else sh.appendRow([uid_(), nombre, true]);
    });
    return true;
  },
  listarPersonal: function (d) {
    exigirAdmin_(d);
    return personal_(d.r);
  },
  guardarPersona: function (d) {
    exigirAdmin_(d);
    var sh = hojaPersonal_(ss_(d.r));
    var nombre = txt_(d.nombre, 40);
    if (!nombre) throw new Error('Escribe el nombre.');
    var rol = d.rol === 'cocina' ? 'cocina' : 'mesero';
    conLock_(function () {
      var f = d.id ? buscarFila_(sh, d.id) : 0;
      if (f) {
        setCol_(sh, f, 'nombre', nombre); setCol_(sh, f, 'rol', rol); setCol_(sh, f, 'activo', d.activo !== false);
        if (d.nuevoPin) setCol_(sh, f, 'pin', "'" + pinLibre_(d.r));
      } else {
        if (personal_(d.r).some(function (p) { return p.activo && p.nombre.toLowerCase() === nombre.toLowerCase(); }))
          throw new Error('Ya hay alguien con ese nombre. Usa también el apellido.');
        agregar_(sh, 'Personal', { id: uid_(), nombre: nombre, rol: rol, pin: "'" + pinLibre_(d.r), activo: true });
      }
      CacheService.getScriptCache().remove('pers_' + d.r);
    });
    return true;
  },
  nuevoQrMesa: function (d) {
    exigirAdmin_(d);
    var sh = ss_(d.r).getSheetByName('Mesas');
    conLock_(function () { var f = buscarFila_(sh, d.id); if (f) sh.getRange(f, 1).setValue(uid_()); });
    return true;
  }
};

function crearPedido_(d, tomadoPor) {
  var ss = ss_(d.r);
  var mesa = filas_(ss.getSheetByName('Mesas')).filter(function (m) { return String(m.id) === String(d.mesa); })[0];
  if (!mesa || mesa.activa === false) throw new Error('Mesa no válida.');
  var menu = {};
  leerMenu_(ss).forEach(function (m) { if (m.disponible) menu[m.id] = m; });
  var items = [], total = 0;
  (d.items || []).slice(0, 40).forEach(function (it) {
    var m = menu[it.id], q = Math.floor(num_(it.qty));
    if (!m || q < 1) return;
    q = Math.min(q, 50);
    items.push({ n: m.nombre, q: q, p: m.precio, nota: String(it.nota || '').slice(0, 120) });
    total += m.precio * q;
  });
  if (!items.length) throw new Error('Tu pedido está vacío o algún producto ya no está disponible.');
  total = Math.round(total * 100) / 100;
  var paraLlevar = d.tipo === 'llevar';
  var cuenta = d.separada ? txt_(d.cliente, 60) : '';
  if (d.separada && !cuenta) throw new Error(tomadoPor ? 'Escribe el nombre de la persona para la cuenta separada.' : 'Escribe tu nombre para la cuenta separada.');
  var sh = ss.getSheetByName('Pedidos');
  var res = conLock_(function () {
    var dia = hoy_();
    var numero = filas_(sh, 400).reduce(function (mx, o) { return String(o.dia) === dia ? Math.max(mx, num_(o.numero)) : mx; }, 0) + 1;
    var id = uid_();
    agregar_(sh, 'Pedidos', { id: id, numero: numero, dia: "'" + dia, fecha: Date.now(), mesaId: String(mesa.id), mesa: String(mesa.nombre),
      cliente: txt_(d.cliente, 60), notas: txt_(d.notas, 300), productos: JSON.stringify(items), total: total, estado: 'nuevo', cobrado: false,
      tipo: paraLlevar ? 'llevar' : 'mesa', cuenta: cuenta, tomadoPor: tomadoPor || '' });
    return { id: id, numero: numero, total: total };
  });
  marcarCambio_(d.r);
  return res;
}

function leerMenu_(ss) {
  return filas_(ss.getSheetByName('Menu')).filter(function (m) { return String(m.nombre).trim(); }).map(function (m) {
    return { id: String(m.id), categoria: String(m.categoria || 'General'), nombre: String(m.nombre), descripcion: String(m.descripcion || ''),
      precio: num_(m.precio), disponible: m.disponible !== false && String(m.disponible).toUpperCase() !== 'FALSE' && String(m.disponible).toUpperCase() !== 'NO',
      foto: String(m.foto || ''), orden: num_(m.orden) };
  }).sort(function (a, b) { return a.orden - b.orden; });
}

function pedidoObj_(o) {
  var items = [];
  try { items = JSON.parse(o.productos); } catch (e) {}
  return { id: String(o.id), numero: num_(o.numero), dia: String(o.dia), t: num_(o.fecha), mesa: String(o.mesa), mesaId: String(o.mesaId),
    cliente: String(o.cliente || ''), notas: String(o.notas || ''), items: items, total: num_(o.total), estado: String(o.estado),
    cobrado: o.cobrado === true || o.cobrado === 'TRUE', tipo: String(o.tipo || 'mesa'), cuenta: String(o.cuenta || ''),
    mesero: String(o.mesero || ''), cobradoPor: String(o.cobradoPor || ''), tomadoPor: String(o.tomadoPor || '') };
}

function pedidosMesa_(ss, mesaId) {
  var limite = Date.now() - 12 * 3600000;
  return filas_(ss.getSheetByName('Pedidos'), 200).map(pedidoObj_)
    .filter(function (o) { return o.mesaId === String(mesaId) && !o.cobrado && o.t > limite; })
    .map(function (o) { return { numero: o.numero, estado: o.estado, total: o.total, items: o.items, tipo: o.tipo, cuenta: o.cuenta }; })
    .reverse();
}

/* ===== Pantallas (no editar esta línea larga) ===== */
var HTML_APP = "<!DOCTYPE html>\n<html lang=\"es\" translate=\"no\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"google\" content=\"notranslate\">\n<link href=\"https://fonts.googleapis.com/css2?family=Inter+Tight:wght@600;800&family=Inter:wght@400;500;600&display=swap\" rel=\"stylesheet\">\n<style>\n:root{color-scheme:light;--bg:#fffaf5;--card:#fff;--ink:#1c140f;--mute:#6f625a;--line:#efe2d6;--brand:#ea580c;--brand2:#c2410c;--soft:#ffedd5;--red:#fee2e2;--amber:#fef3c7;--green:#dcfce7}\n*{box-sizing:border-box;min-width:0}\nbody{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 Inter,system-ui,sans-serif;overflow-x:clip}\nh1,h2,h3{font-family:\"Inter Tight\",Inter,sans-serif;line-height:1.15;margin:0}\na{color:var(--brand2)}\nbutton{font:inherit;cursor:pointer;border:0;border-radius:12px;min-height:44px;padding:0 16px;font-weight:600}\nbutton:disabled{opacity:.55;cursor:wait}\nbutton:focus-visible,a:focus-visible,input:focus-visible,select:focus-visible{outline:3px solid var(--brand);outline-offset:2px}\n.p{background:var(--brand);color:#fff}.s{background:var(--card);color:var(--ink);box-shadow:inset 0 0 0 1px var(--line)}.d{background:var(--red);color:#991b1b}\ninput,textarea,select{font:inherit;font-size:16px;width:100%;padding:10px 12px;border-radius:12px;border:1px solid var(--line);background:var(--card);color:var(--ink)}\nlabel{display:block;font-size:14px;font-weight:600;margin:10px 0 4px}\nheader{position:sticky;top:0;z-index:5;background:var(--brand);color:#fff}\n.bar{max-width:1240px;margin:auto;display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:10px 16px}\n.logo{font:800 22px \"Inter Tight\",sans-serif;margin-right:auto}\nnav{display:flex;gap:4px;overflow-x:auto}\nnav button{flex:none;background:transparent;color:#fff;min-height:38px;padding:0 12px;border-radius:10px;white-space:nowrap;font-size:15px}\nnav button.on{background:#fff;color:var(--brand2)}\nmain{max-width:1240px;margin:auto;padding:16px}\n.narrow{max-width:700px;margin:auto}\n.card{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:16px}\n.grid{display:grid;gap:12px}\n.mute{color:var(--mute);font-size:14px}\n.tag{display:inline-block;padding:3px 10px;border-radius:99px;font-size:13px;font-weight:600;white-space:nowrap}\n.t-nuevo{background:var(--red)}.t-preparando{background:var(--amber)}.t-listo{background:var(--green)}.t-entregado{background:var(--line)}\n.cats{display:flex;gap:6px;overflow-x:auto;padding:4px 0 10px}\n.cats button{flex:none;min-height:38px;border-radius:99px;white-space:nowrap}\n.item{display:flex;gap:12px;align-items:center}\n.pic{flex:none;width:64px;height:64px;border-radius:14px;background:var(--soft);display:grid;place-items:center;font:800 22px \"Inter Tight\";color:var(--brand2);overflow:hidden}\n.pic img{width:100%;height:100%;object-fit:cover}\n.qty{display:flex;align-items:center;gap:8px}.qty button{min-height:40px;width:40px;padding:0;border-radius:50%}\n.float{position:fixed;left:0;right:0;bottom:0;padding:12px 16px;z-index:6}\n.float button{width:100%;max-width:700px;display:flex;justify-content:space-between;align-items:center;margin:auto;min-height:56px;font-size:18px;box-shadow:0 8px 24px #0004}\n.sheet{position:fixed;inset:0;background:#0007;z-index:7;display:flex;align-items:flex-end}\n.sheet>div{background:var(--card);width:100%;max-width:700px;margin:auto auto 0;border-radius:24px 24px 0 0;padding:18px;max-height:90vh;overflow:auto}\n.toast{position:fixed;top:70px;left:50%;transform:translateX(-50%);background:var(--ink);color:var(--bg);padding:12px 18px;border-radius:14px;font-weight:600;z-index:9;max-width:92vw;text-align:center}\n.cols{display:grid;gap:12px;grid-template-columns:repeat(3,minmax(0,1fr))}\n.col{background:var(--soft);border-radius:18px;padding:12px}\n.col h2{font-size:18px;display:flex;justify-content:space-between;align-items:center;margin-bottom:10px}\n.order{border-left:5px solid var(--brand)}\n.order li{font-size:17px}.order ul{padding-left:0;list-style:none;margin:8px 0}\n.note{color:#b91c1c;font-size:14px;margin-left:24px}\n.kpis{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr))}\n.kpis b{display:block;font:800 28px \"Inter Tight\"}\n.row{display:flex;align-items:center;gap:10px;justify-content:space-between;flex-wrap:wrap}\n.hbar{display:grid;grid-template-columns:minmax(0,9em) minmax(0,1fr) auto;gap:8px;align-items:center;font-size:14px;margin:6px 0}\n.hbar i{display:block;height:14px;border-radius:7px;background:var(--brand)}\ntable{width:100%;border-collapse:collapse;font-size:14px}th{text-align:left;color:var(--mute);font-weight:500;padding:6px}td{padding:6px;border-top:1px solid var(--line);vertical-align:top}\n.qrs{display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(220px,1fr))}\n.qr{background:#fff;border:1px solid var(--line);border-radius:18px;padding:14px;text-align:center;break-inside:avoid}\n.qr canvas{width:180px;height:180px}\n.copy{display:flex;gap:6px}.copy input{font-size:13px}\n.big{font-size:clamp(28px,5vw,40px)}\n.pin{letter-spacing:.4em;text-align:center;font-size:28px}\n.err{background:var(--red);color:#991b1b;border-radius:12px;padding:10px 12px;margin-top:10px}\n.center{text-align:center}\n.logoimg{height:40px;width:40px;border-radius:10px;background:#fff;object-fit:contain;vertical-align:middle;margin-right:10px}\n.alarma{position:fixed;inset:0;z-index:20;background:#b91c1c;color:#fff;display:grid;place-items:center;padding:20px;text-align:center}\n.alarma h2{font-size:clamp(30px,8vw,54px);margin:6px 0}.alarma p{font-size:20px;margin:4px 0}\n.alarma button{min-height:60px;font-size:20px;margin:8px}\n.mesas{display:grid;gap:10px;grid-template-columns:repeat(auto-fill,minmax(130px,1fr))}.mesas button{min-height:80px;font-size:18px}\n.llama{background:var(--red)!important;box-shadow:inset 0 0 0 3px #dc2626!important}\n.llevar{background:#1d4ed8;color:#fff}\n.seg{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:6px}.seg button{min-height:52px;line-height:1.2;padding:6px 10px}\n.flash{animation:fl 1s 3}@keyframes fl{50%{background:var(--green)}}\n@media(max-width:800px){.cols{grid-template-columns:minmax(0,1fr)}.kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.kpis b{font-size:22px}}\n@media(max-width:600px){.stack thead{display:none}.stack tr{display:grid;padding-block:8px}.stack td{border:0;padding:2px 0}}\n@media print{header,.noprint{display:none!important}body{background:#fff}main{padding:0}.qr{border:2px solid #000}}\n</style>\n</head>\n<body>\n<header class=\"noprint\"><div class=\"bar\"><span class=\"logo\" id=\"logo\">MesaQR</span><nav id=\"nav\"></nav></div></header>\n<main id=\"app\"><p class=\"mute\">Cargando…</p></main>\n<div id=\"toast\" class=\"toast\" hidden></div>\n<script src=\"https://cdnjs.cloudflare.com/ajax/libs/qrious/4.0.2/qrious.min.js\"></script>\n<script>\n(function(){\nvar BOOT = \"__BOOT__\";\nvar $ = function(s){return document.querySelector(s)};\nvar esc = function(v){return String(v==null?\"\":v).replace(/[&<>\"']/g,function(c){return {\"&\":\"&amp;\",\"<\":\"&lt;\",\">\":\"&gt;\",'\"':\"&quot;\",\"'\":\"&#39;\"}[c]})};\nvar money = function(n){return \"$\"+Number(n||0).toFixed(2)};\nvar ago = function(t){var m=Math.floor((Date.now()-t)/60000);return m<1?\"ahora\":m<60?\"hace \"+m+\" min\":m<1440?\"hace \"+Math.floor(m/60)+\" h\":\"hace \"+Math.floor(m/1440)+\" días\"};\nvar LABEL = {nuevo:\"Nuevo\",preparando:\"En preparación\",listo:\"Listo para servir\",entregado:\"Entregado\"};\nvar CALL = {mesero:\"Llama al mesero\",cuenta:\"Pide la cuenta\",tomar_pedido:\"Quiere que le tomen el pedido\"};\nvar S = {}; // estado de la pantalla\nvar app = $(\"#app\");\n\nfunction call(accion, d){\n  return new Promise(function(ok, no){\n    google.script.run.withSuccessHandler(function(res){res&&res.ok?ok(res.data):no(new Error(res?res.error:\"Sin respuesta\"))})\n      .withFailureHandler(function(e){var m=e&&e.message?String(e.message):\"\";no(new Error(m&&!/network|NetworkError/i.test(m)?m+\" (Prueba abrir esta página en una ventana de incógnito, con una sola cuenta de Google.)\":\"Sin conexión. Revisa el internet e intenta de nuevo.\"))}).api(accion, d||{});\n  });\n}\nfunction toast(m){var t=$(\"#toast\");t.textContent=m;t.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(function(){t.hidden=true},3500)}\nfunction link(q){return BOOT.url+\"?\"+Object.keys(q).map(function(k){return k+\"=\"+encodeURIComponent(q[k])}).join(\"&\")}\nfunction store(k,v){try{if(v===undefined)return localStorage.getItem(\"mesaqr-\"+k);if(v===null)localStorage.removeItem(\"mesaqr-\"+k);else localStorage.setItem(\"mesaqr-\"+k,v)}catch(e){}}\nvar actx=null;\nfunction beep(){try{actx=actx||new (window.AudioContext||window.webkitAudioContext)();[0,.25,.5].forEach(function(t){var o=actx.createOscillator(),g=actx.createGain();o.frequency.value=880;o.connect(g);g.connect(actx.destination);g.gain.setValueAtTime(.35,actx.currentTime+t);g.gain.exponentialRampToValueAtTime(.001,actx.currentTime+t+.2);o.start(actx.currentTime+t);o.stop(actx.currentTime+t+.2)})}catch(e){}}\ndocument.addEventListener(\"pointerdown\",function(){try{actx=actx||new (window.AudioContext||window.webkitAudioContext)();actx.resume()}catch(e){}},{once:true});\nfunction ponerLogo(nombre,logo){$(\"#logo\").innerHTML=(logo?'<img class=\"logoimg\" src=\"'+esc(logo)+'\" alt=\"\">':'')+esc(nombre)}\nfunction setNav(items, on){\n  $(\"#nav\").innerHTML=items.map(function(x){return '<button data-a=\"tab\" data-t=\"'+x[0]+'\" class=\"'+(x[0]===on?\"on\":\"\")+'\">'+x[1]+'</button>'}).join(\"\");\n}\nfunction fail(e){app.innerHTML='<div class=\"narrow card center\" style=\"margin-top:30px\"><h2>Ups</h2><p>'+esc(e.message)+'</p><button class=\"p\" onclick=\"location.reload()\">Intentar de nuevo</button></div>'}\nfunction busy(btn,on){if(btn){btn.disabled=on}}\n\n/* ======================= CLIENTE EN LA MESA ======================= */\nfunction iniciarCliente(){\n  S={modo:\"cliente\",cart:{},cat:\"Todo\",sheet:false,tipo:\"mesa\",separada:store(\"sep-\"+BOOT.mesa)===\"1\",cliente:store(\"nombre\")||\"\"};\n  call(\"menuMesa\",{r:BOOT.r,mesa:BOOT.mesa}).then(function(d){\n    S.d=d; S.items={}; d.menu.forEach(function(m){S.items[m.id]=m});\n    ponerLogo(d.restaurante,d.logo); renderCliente();\n    setInterval(function(){\n      if(S.sheet)return;\n      call(\"misPedidos\",{r:BOOT.r,mesa:BOOT.mesa}).then(function(p){\n        var antes=JSON.stringify(S.d.pedidos.map(function(o){return o.estado}));\n        S.d.pedidos=p; if(JSON.stringify(p.map(function(o){return o.estado}))!==antes&&!S.sheet)renderCliente();\n      }).catch(function(){});\n    },15000);\n  }).catch(fail);\n}\nfunction renderCliente(){\n  var d=S.d, cart=S.cart;\n  var lines=Object.keys(cart).filter(function(id){return cart[id].qty>0&&S.items[id]});\n  var count=0,total=0; lines.forEach(function(id){count+=cart[id].qty;total+=S.items[id].precio*cart[id].qty});\n  var cats=[\"Todo\"]; d.menu.forEach(function(m){if(cats.indexOf(m.categoria)<0)cats.push(m.categoria)});\n  var secs=cats.slice(1).filter(function(c){return S.cat===\"Todo\"||S.cat===c});\n  var h='<div class=\"narrow\" style=\"padding-bottom:90px\">'+\n    '<div class=\"row\"><div class=\"row\" style=\"justify-content:flex-start;flex-wrap:nowrap\">'+(d.logo?'<img src=\"'+esc(d.logo)+'\" alt=\"\" style=\"width:64px;height:64px;border-radius:14px;object-fit:contain;background:#fff;border:1px solid var(--line)\">':'')+'<div><h2>'+esc(d.restaurante)+'</h2><p class=\"mute\" style=\"margin:2px 0 0\">'+esc(d.mesa)+'</p></div></div><button class=\"s\" data-a=\"llamar\" data-t=\"mesero\">Llamar mesero</button></div>'+\n    '<div class=\"card\" style=\"background:var(--soft);border:0;margin-top:12px\"><b>¿Cómo quieres pedir?</b><p class=\"mute\" style=\"margin:4px 0 10px\">Elige tus platos y envíalos a cocina, o si prefieres, el mesero llega a tomarte la orden.</p>'+\n    '<div class=\"row\" style=\"justify-content:flex-start\"><button class=\"s\" data-a=\"llamar\" data-t=\"tomar_pedido\">Que el mesero me tome el pedido</button><button class=\"s\" data-a=\"pedirCuenta\">Pedir la cuenta</button></div></div>';\n  if(d.pedidos.length){\n    h+='<h3 style=\"margin:16px 0 8px\">Tus pedidos</h3><div class=\"grid\">'+d.pedidos.map(function(o){return '<div class=\"card row\"><div><b>Pedido #'+o.numero+' · '+money(o.total)+'</b> '+(o.tipo===\"llevar\"?'<span class=\"tag llevar\">Para llevar</span>':'')+'<div class=\"mute\">'+o.items.map(function(i){return i.q+\"× \"+esc(i.n)}).join(\", \")+'</div><div class=\"mute\">'+(o.cuenta?\"Cuenta separada: \"+esc(o.cuenta):\"Cuenta de la mesa\")+'</div></div><span class=\"tag t-'+o.estado+'\">'+LABEL[o.estado]+'</span></div>'}).join(\"\")+'</div>';\n  }\n  h+='<div class=\"cats\" style=\"margin-top:14px\">'+cats.map(function(c){return '<button class=\"'+(c===S.cat?\"p\":\"s\")+'\" data-a=\"cat\" data-c=\"'+esc(c)+'\">'+esc(c)+'</button>'}).join(\"\")+'</div>';\n  if(!d.menu.length) h+='<p class=\"mute\">El menú todavía está vacío.</p>';\n  secs.forEach(function(c){\n    h+='<h3 style=\"margin:14px 0 8px\">'+esc(c)+'</h3><div class=\"grid\">'+d.menu.filter(function(m){return m.categoria===c}).map(function(m){\n      var q=(cart[m.id]&&cart[m.id].qty)||0;\n      return '<div class=\"card item\"><div class=\"pic\">'+(m.foto?'<img src=\"'+esc(m.foto)+'\" alt=\"\" loading=\"lazy\">':esc(m.nombre.charAt(0)))+'</div><div style=\"flex:1\"><b>'+esc(m.nombre)+'</b><div class=\"mute\">'+esc(m.descripcion)+'</div><b style=\"color:var(--brand2)\">'+money(m.precio)+'</b></div>'+\n        (q?'<div class=\"qty\"><button class=\"s\" data-a=\"add\" data-i=\"'+m.id+'\" data-d=\"-1\" aria-label=\"Quitar\">−</button><b>'+q+'</b><button class=\"p\" data-a=\"add\" data-i=\"'+m.id+'\" data-d=\"1\" aria-label=\"Agregar uno\">+</button></div>':'<button class=\"p\" data-a=\"add\" data-i=\"'+m.id+'\" data-d=\"1\">Agregar</button>')+'</div>';\n    }).join(\"\")+'</div>';\n  });\n  h+='</div>';\n  if(count&&!S.sheet) h+='<div class=\"float\"><button class=\"p\" data-a=\"abrir\"><span>Ver pedido ('+count+')</span><span>'+money(total)+'</span></button></div>';\n  if(S.sheet) h+='<div class=\"sheet\" data-a=\"cerrar\"><div data-stop=\"1\"><div class=\"row\"><h2>Tu pedido · '+esc(d.mesa)+'</h2><button class=\"s\" data-a=\"cerrar\" aria-label=\"Cerrar\">✕</button></div>'+\n    '<div class=\"grid\" style=\"margin-top:12px\">'+lines.map(function(id){var l=cart[id],m=S.items[id];return '<div><div class=\"row\"><span><b>'+l.qty+'×</b> '+esc(m.nombre)+'</span><b>'+money(m.precio*l.qty)+'</b></div><input data-nota=\"'+id+'\" placeholder=\"Nota (ej. sin cebolla)\" value=\"'+esc(l.nota||\"\")+'\" maxlength=\"120\" style=\"margin-top:6px\"></div>'}).join(\"\")+'</div>'+\n    '<label style=\"margin-top:14px\">¿Es para comer aquí o para llevar?</label><div class=\"seg\"><button class=\"'+(S.tipo===\"mesa\"?\"p\":\"s\")+'\" data-a=\"tipo\" data-v=\"mesa\">Para comer aquí</button><button class=\"'+(S.tipo===\"llevar\"?\"p\":\"s\")+'\" data-a=\"tipo\" data-v=\"llevar\">Para llevar 🥡</button></div>'+\n    '<label>¿Cómo van a pagar?</label><div class=\"seg\"><button class=\"'+(!S.separada?\"p\":\"s\")+'\" data-a=\"sep\" data-v=\"0\">Una sola cuenta para la mesa</button><button class=\"'+(S.separada?\"p\":\"s\")+'\" data-a=\"sep\" data-v=\"1\">Cuenta separada (a mi nombre)</button></div>'+\n    '<input id=\"cname\" placeholder=\"'+(S.separada?\"Tu nombre (necesario para la cuenta separada)\":\"Tu nombre (opcional)\")+'\" maxlength=\"60\" style=\"margin-top:12px\" value=\"'+esc(S.cliente||\"\")+'\"'+(S.separada?\" required\":\"\")+'>'+\n    '<textarea id=\"cnotes\" placeholder=\"Comentarios para la cocina (opcional)\" rows=\"2\" maxlength=\"300\" style=\"margin-top:8px\">'+esc(S.notasCocina||\"\")+'</textarea>'+\n    '<div class=\"row\" style=\"margin:12px 0;font-size:20px\"><b>Total</b><b>'+money(total)+'</b></div>'+\n    '<button class=\"p\" style=\"width:100%;min-height:56px;font-size:18px\" data-a=\"enviar\">Enviar pedido a cocina</button></div></div>';\n  if(S.pideCuenta) h+='<div class=\"sheet\" data-a=\"cerrarCuenta\"><div data-stop=\"1\"><div class=\"row\"><h2>¿Cómo quieren pagar?</h2><button class=\"s\" data-a=\"cerrarCuenta\" aria-label=\"Cerrar\">✕</button></div><p class=\"mute\">Le avisamos al mesero para que traiga la cuenta.</p>'+\n    '<div class=\"grid\"><button class=\"p\" style=\"min-height:56px\" data-a=\"llamar\" data-t=\"cuenta\" data-det=\"junta\">Una sola cuenta para toda la mesa</button><button class=\"s\" style=\"min-height:56px\" data-a=\"llamar\" data-t=\"cuenta\" data-det=\"separada\">Cuentas separadas</button></div></div></div>';\n  app.innerHTML=h;\n}\n\n/* ======================= PERSONAL (cocina, meseros, admin) ======================= */\nfunction iniciarPersonal(){\n  S={modo:\"personal\",pin:store(\"pin-\"+BOOT.r)||\"\",tab:BOOT.p||\"\",version:\"\",pedidos:[],llamadas:[],prevNew:null,prevCalls:null,rango:\"hoy\"};\n  if(!S.pin) return pantallaPin();\n  call(\"entrar\",{r:BOOT.r,pin:S.pin}).then(entrado).catch(function(e){store(\"pin-\"+BOOT.r,null);pantallaPin(e.message)});\n}\nfunction pantallaPin(msg){\n  setNav([],\"\");\n  app.innerHTML='<form class=\"narrow card center\" style=\"max-width:420px;margin-top:30px\" data-f=\"pin\"><h2>Entrada del personal</h2><p class=\"mute\">Escribe el PIN que te dio el administrador.</p>'+\n    '<input id=\"pin\" class=\"pin\" inputmode=\"numeric\" autocomplete=\"off\" maxlength=\"8\" required autofocus>'+(msg?'<div class=\"err\">'+esc(msg)+'</div>':'')+\n    '<button class=\"p\" style=\"width:100%;margin-top:12px\">Entrar</button></form>';\n}\nfunction entrado(d){\n  S.rol=d.rol; S.tipoUsuario=d.tipo||\"\"; S.logo=d.logo||\"\"; ponerLogo(d.restaurante,d.logo);\n  var tabs=d.tipo===\"cocina\"?[[\"cocina\",\"Cocina\"]]:[[\"meseros\",\"Meseros\"],[\"tomar\",\"Tomar pedido\"],[\"cocina\",\"Cocina\"]];\n  if(S.rol===\"admin\") tabs=tabs.concat([[\"dashboard\",\"Dashboard\"],[\"menu\",\"Menú\"],[\"mesas\",\"Mesas y QR\"],[\"personal\",\"Personal\"],[\"ajustes\",\"Logo\"]]);\n  tabs.push([\"salir\",d.nombre&&S.rol!==\"admin\"?\"Salir (\"+esc(d.nombre)+\")\":\"Salir\"]);\n  S.tabs=tabs;\n  if(!tabs.some(function(t){return t[0]===S.tab})) S.tab=S.rol===\"admin\"?\"dashboard\":d.tipo===\"mesero\"?\"meseros\":\"cocina\";\n  abrirTab(S.tab);\n  clearInterval(S.timer);\n  S.timer=setInterval(function(){if(S.tab===\"cocina\"||S.tab===\"meseros\"||S.tab===\"tomar\"||S.tipoUsuario===\"mesero\")cargarTablero()},4000);\n  if(S.tab!==\"cocina\"&&S.tab!==\"meseros\")cargarTablero();\n  try{if(navigator.wakeLock)navigator.wakeLock.request(\"screen\").catch(function(){})}catch(x){}\n}\nfunction abrirTab(t){\n  if(t===\"salir\"){store(\"pin-\"+BOOT.r,null);clearInterval(S.timer);S.pin=\"\";return pantallaPin()}\n  S.tab=t; setNav(S.tabs,t); scrollTo(0,0);\n  if(t===\"cocina\"||t===\"meseros\"){S.version=\"\";renderTablero();cargarTablero()}\n  else if(t===\"dashboard\") cargarDashboard();\n  else if(t===\"personal\") cargarPersonal();\n  else if(t===\"tomar\") cargarTomar();\n  else if(t===\"ajustes\") renderAjustes();\n  else { app.innerHTML='<p class=\"mute\">Cargando…</p>'; cargarAdmin(); }\n}\nfunction cargarTablero(){\n  if(S.cargando)return; S.cargando=true;\n  call(\"tablero\",{r:BOOT.r,pin:S.pin,version:S.version}).then(function(d){\n    S.cargando=false;\n    if(d.igual)return;\n    S.version=d.version; S.pedidos=d.pedidos; S.llamadas=d.llamadas;\n    var nuevos=d.pedidos.filter(function(o){return o.estado===\"nuevo\"}).map(function(o){return o.id}), ll=d.llamadas.map(function(c){return c.id});\n    if(S.prevNew&&S.tab===\"cocina\"&&nuevos.some(function(i){return S.prevNew.indexOf(i)<0}))beep();\n    var nuevosListos=S.prevListos?d.pedidos.filter(function(o){return o.estado===\"listo\"&&S.prevListos.indexOf(o.id)<0}):[];\n    S.recienListos=nuevosListos.map(function(o){return o.id});\n    var esMesero=S.tipoUsuario!==\"cocina\"&&S.tab!==\"cocina\";\n    var nuevasLl=S.prevCalls?d.llamadas.filter(function(c){return S.prevCalls.indexOf(c.id)<0}):[];\n    if(esMesero&&nuevasLl.length)alarma(nuevasLl);\n    if(esMesero&&nuevosListos.length){beep();vibrar();toast(\"¡Cocina avisa! Listo: \"+nuevosListos.map(function(o){return \"#\"+o.numero+\" \"+o.mesa}).join(\", \"))}\n    if(S.alarma){S.alarma=S.alarma.filter(function(c){return ll.indexOf(c.id)>=0});pintarAlarma()}\n    S.prevNew=nuevos; S.prevCalls=ll; S.prevListos=d.pedidos.filter(function(o){return o.estado===\"listo\"}).map(function(o){return o.id});\n    if(S.tab===\"cocina\"||S.tab===\"meseros\")renderTablero();\n    if(S.tab===\"tomar\"&&!S.tp.mesa&&S.tpData)renderTomar();\n  }).catch(function(e){S.cargando=false;if(/PIN/.test(e.message)){store(\"pin-\"+BOOT.r,null);pantallaPin(e.message)}});\n}\nfunction vibrar(){try{navigator.vibrate&&navigator.vibrate([400,150,400,150,400])}catch(x){}}\nfunction alarma(lista){\n  S.alarma=(S.alarma||[]).concat(lista.filter(function(c){return !(S.alarma||[]).some(function(a){return a.id===c.id})}));\n  pintarAlarma();\n}\nfunction pintarAlarma(){\n  var el=$(\"#alarma\");\n  if(!S.alarma||!S.alarma.length){if(el)el.remove();clearInterval(S.alarmaT);S.alarmaT=null;return}\n  if(!el){el=document.createElement(\"div\");el.id=\"alarma\";el.className=\"alarma\";el.setAttribute(\"role\",\"alertdialog\");document.body.appendChild(el)}\n  var c=S.alarma[0];\n  el.innerHTML='<div><p>🔔 Te llaman</p><h2>'+esc(c.mesa)+'</h2><p><b>'+CALL[c.tipo]+(c.tipo===\"cuenta\"?(c.detalle===\"separada\"?\" (cuentas separadas)\":\" (una sola cuenta)\"):\"\")+'</b></p>'+(S.alarma.length>1?'<p>y '+(S.alarma.length-1)+' mesa(s) más</p>':'')+\n    '<div><button class=\"s\" data-a=\"voy\" data-id=\"'+c.id+'\">Voy para allá</button>'+(c.tipo!==\"cuenta\"?'<button class=\"p\" style=\"background:#fff;color:#b91c1c\" data-a=\"voyTomar\" data-id=\"'+c.id+'\" data-m=\"'+esc(c.mesa)+'\">Tomar su pedido</button>':'')+'</div>'+\n    '<button class=\"s\" style=\"min-height:44px;font-size:16px;background:transparent;color:#fff;box-shadow:inset 0 0 0 2px #fff\" data-a=\"silenciar\">Ver después</button></div>';\n  beep();vibrar();\n  if(!S.alarmaT)S.alarmaT=setInterval(function(){if(S.alarma&&S.alarma.length){beep();vibrar()}},5000);\n}\nfunction cargarTomar(){\n  S.tp=S.tp||{mesa:null,cart:{},tipo:\"mesa\",sep:false,cliente:\"\",notas:\"\",cat:\"Todo\",sheet:false};\n  if(S.tpData)return renderTomar();\n  app.innerHTML='<p class=\"mute\">Cargando menú…</p>';\n  call(\"menuPersonal\",{r:BOOT.r,pin:S.pin}).then(function(d){S.tpData=d;S.tpItems={};d.menu.forEach(function(m){S.tpItems[m.id]=m});if(S.tab===\"tomar\")renderTomar()}).catch(fail);\n}\nfunction renderTomar(){\n  var tp=S.tp,d=S.tpData;\n  if(!tp.mesa){\n    var llamando={};(S.llamadas||[]).forEach(function(c){llamando[c.mesa]=1});\n    app.innerHTML='<div class=\"row\" style=\"margin-bottom:12px\"><h1 class=\"big\">Tomar pedido</h1><button class=\"s\" data-a=\"tpRecargar\">Actualizar menú</button></div><p>¿En qué mesa estás?</p>'+\n      '<div class=\"mesas\">'+d.mesas.map(function(m){return '<button class=\"s'+(llamando[m.nombre]?\" llama\":\"\")+'\" data-a=\"tpMesa\" data-id=\"'+m.id+'\">'+esc(m.nombre)+(llamando[m.nombre]?'<br><small>te llama</small>':'')+'</button>'}).join(\"\")+'</div>';\n    return;\n  }\n  var mesa=d.mesas.filter(function(m){return m.id===tp.mesa})[0]||{nombre:\"\"};\n  var lines=Object.keys(tp.cart).filter(function(id){return tp.cart[id].qty>0&&S.tpItems[id]});\n  var count=0,total=0;lines.forEach(function(id){count+=tp.cart[id].qty;total+=S.tpItems[id].precio*tp.cart[id].qty});\n  var cats=[\"Todo\"];d.menu.forEach(function(m){if(cats.indexOf(m.categoria)<0)cats.push(m.categoria)});\n  var h='<div class=\"narrow\" style=\"padding-bottom:90px\"><div class=\"row\"><h1 class=\"big\">'+esc(mesa.nombre)+'</h1><button class=\"s\" data-a=\"tpCambiar\">Cambiar mesa</button></div>'+\n    '<div class=\"cats\" style=\"margin-top:10px\">'+cats.map(function(c){return '<button class=\"'+(c===tp.cat?\"p\":\"s\")+'\" data-a=\"tpCat\" data-c=\"'+esc(c)+'\">'+esc(c)+'</button>'}).join(\"\")+'</div><div class=\"grid\">'+\n    d.menu.filter(function(m){return tp.cat===\"Todo\"||m.categoria===tp.cat}).map(function(m){var q=(tp.cart[m.id]&&tp.cart[m.id].qty)||0;\n      return '<div class=\"card item\" style=\"padding:10px 12px\"><div style=\"flex:1\"><b>'+esc(m.nombre)+'</b> <span style=\"color:var(--brand2);font-weight:600\">'+money(m.precio)+'</span></div>'+\n      (q?'<div class=\"qty\"><button class=\"s\" data-a=\"tpAdd\" data-i=\"'+m.id+'\" data-d=\"-1\" aria-label=\"Quitar\">−</button><b>'+q+'</b><button class=\"p\" data-a=\"tpAdd\" data-i=\"'+m.id+'\" data-d=\"1\" aria-label=\"Agregar uno\">+</button></div>':'<button class=\"p\" data-a=\"tpAdd\" data-i=\"'+m.id+'\" data-d=\"1\">Agregar</button>')+'</div>'}).join(\"\")+'</div></div>';\n  if(count&&!tp.sheet)h+='<div class=\"float\"><button class=\"p\" data-a=\"tpAbrir\"><span>Revisar pedido ('+count+')</span><span>'+money(total)+'</span></button></div>';\n  if(tp.sheet)h+='<div class=\"sheet\" data-a=\"tpCerrar\"><div data-stop=\"1\"><div class=\"row\"><h2>Pedido · '+esc(mesa.nombre)+'</h2><button class=\"s\" data-a=\"tpCerrar\" aria-label=\"Cerrar\">✕</button></div>'+\n    '<div class=\"grid\" style=\"margin-top:12px\">'+lines.map(function(id){var l=tp.cart[id],m=S.tpItems[id];return '<div><div class=\"row\"><span><b>'+l.qty+'×</b> '+esc(m.nombre)+'</span><b>'+money(m.precio*l.qty)+'</b></div><input data-tpnota=\"'+id+'\" placeholder=\"Nota (ej. sin cebolla)\" value=\"'+esc(l.nota||\"\")+'\" maxlength=\"120\" style=\"margin-top:6px\"></div>'}).join(\"\")+'</div>'+\n    '<label style=\"margin-top:14px\">¿Comer aquí o para llevar?</label><div class=\"seg\"><button class=\"'+(tp.tipo===\"mesa\"?\"p\":\"s\")+'\" data-a=\"tpTipo\" data-v=\"mesa\">Comer aquí</button><button class=\"'+(tp.tipo===\"llevar\"?\"p\":\"s\")+'\" data-a=\"tpTipo\" data-v=\"llevar\">Para llevar 🥡</button></div>'+\n    '<label>¿A qué cuenta va?</label><div class=\"seg\"><button class=\"'+(!tp.sep?\"p\":\"s\")+'\" data-a=\"tpSep\" data-v=\"0\">Cuenta de la mesa</button><button class=\"'+(tp.sep?\"p\":\"s\")+'\" data-a=\"tpSep\" data-v=\"1\">Cuenta separada</button></div>'+\n    '<input id=\"tpcliente\" placeholder=\"'+(tp.sep?\"Nombre de la persona (necesario)\":\"Nombre del cliente (opcional)\")+'\" maxlength=\"60\" style=\"margin-top:12px\" value=\"'+esc(tp.cliente)+'\">'+\n    '<textarea id=\"tpnotas\" placeholder=\"Comentarios para la cocina (opcional)\" rows=\"2\" maxlength=\"300\" style=\"margin-top:8px\">'+esc(tp.notas)+'</textarea>'+\n    '<div class=\"row\" style=\"margin:12px 0;font-size:20px\"><b>Total</b><b>'+money(total)+'</b></div>'+\n    '<button class=\"p\" style=\"width:100%;min-height:56px;font-size:18px\" data-a=\"tpEnviar\">Enviar a cocina</button></div></div>';\n  app.innerHTML=h;\n}\nfunction guardarTp(){var c=$(\"#tpcliente\"),n=$(\"#tpnotas\");if(c)S.tp.cliente=c.value;if(n)S.tp.notas=n.value}\nfunction renderAjustes(){\n  app.innerHTML='<div class=\"narrow\"><h1 class=\"big\" style=\"margin-bottom:12px\">Logo del restaurante</h1><div class=\"card center\">'+\n    (S.logo?'<img src=\"'+esc(S.logo)+'\" alt=\"Logo actual\" style=\"width:160px;height:160px;object-fit:contain;border-radius:18px;border:1px solid var(--line);background:#fff\">':'<div class=\"pic\" style=\"width:160px;height:160px;margin:auto;font-size:40px\">Logo</div>')+\n    '<p class=\"mute\">Sale arriba del menú que ven los clientes, en las pantallas del personal y en los QR impresos.</p>'+\n    '<label class=\"p\" style=\"display:inline-flex;align-items:center;min-height:48px;padding:0 20px;border-radius:12px;cursor:pointer;margin:0\">Subir logo (foto o imagen)<input type=\"file\" id=\"logofile\" accept=\"image/*\" hidden></label>'+\n    (S.logo?' <button class=\"s\" data-a=\"quitarLogo\">Quitar logo</button>':'')+'<p id=\"logomsg\" class=\"mute\" role=\"status\"></p></div></div>';\n}\nfunction subirLogo(file){\n  var msg=$(\"#logomsg\");msg.textContent=\"Preparando la imagen…\";\n  var img=new Image(),url=URL.createObjectURL(file);\n  img.onload=function(){\n    var max=240,w=img.width,h=img.height,k=Math.min(1,max/Math.max(w,h));w=Math.round(w*k);h=Math.round(h*k);\n    var cv=document.createElement(\"canvas\");cv.width=w;cv.height=h;var cx=cv.getContext(\"2d\");cx.fillStyle=\"#fff\";cx.fillRect(0,0,w,h);cx.drawImage(img,0,0,w,h);\n    var q=.85,data=cv.toDataURL(\"image/jpeg\",q);while(data.length>40000&&q>.4){q-=.15;data=cv.toDataURL(\"image/jpeg\",q)}\n    URL.revokeObjectURL(url);msg.textContent=\"Guardando…\";\n    call(\"guardarLogo\",{r:BOOT.r,pin:S.pin,logo:data}).then(function(){S.logo=data;ponerLogo($(\"#logo\").textContent,data);if(S.adm)S.adm.logo=data;renderAjustes();toast(\"¡Logo guardado!\")}).catch(function(e){msg.textContent=e.message});\n  };\n  img.onerror=function(){msg.textContent=\"No se pudo abrir esa imagen. Prueba con una foto JPG o PNG.\"};\n  img.src=url;\n}\ndocument.addEventListener(\"change\",function(e){if(e.target.id===\"logofile\"&&e.target.files[0])subirLogo(e.target.files[0])});\nvar COLS=[[\"nuevo\",\"Nuevos\",\"preparando\",\"Empezar\"],[\"preparando\",\"En preparación\",\"listo\",\"¡Listo!\"],[\"listo\",\"Listos para servir\",\"entregado\",\"Entregado\"]];\nfunction items(o){return o.items.map(function(i){return i.q+\"× \"+esc(i.n)}).join(\", \")}\nfunction renderTablero(){\n  if(S.tab===\"cocina\"){\n    app.innerHTML='<div class=\"row\" style=\"margin-bottom:12px\"><h1 class=\"big\">Cocina</h1><span class=\"mute\">Los pedidos llegan solos. Toca la pantalla una vez para activar el sonido.</span></div>'+\n    '<div class=\"cols\">'+COLS.map(function(c){var l=S.pedidos.filter(function(o){return o.estado===c[0]}).sort(function(a,b){return a.t-b.t});\n      return '<section class=\"col\"><h2>'+c[1]+'<span class=\"tag\" style=\"background:var(--card)\">'+l.length+'</span></h2><div class=\"grid\">'+\n      (l.length?l.map(function(o){return '<article class=\"card order\"'+(o.tipo===\"llevar\"?' style=\"border-left-color:#1d4ed8\"':'')+'><div class=\"row\"><h3>#'+o.numero+' · '+esc(o.mesa)+'</h3><span class=\"mute\">'+ago(o.t)+'</span></div>'+(o.tipo===\"llevar\"?'<span class=\"tag llevar\">PARA LLEVAR</span>':'')+(o.cliente?'<div class=\"mute\">'+esc(o.cliente)+'</div>':'')+\n        '<ul>'+o.items.map(function(i){return '<li><b>'+i.q+'×</b> '+esc(i.n)+(i.nota?'<div class=\"note\">→ '+esc(i.nota)+'</div>':'')+'</li>'}).join(\"\")+'</ul>'+\n        (o.notas?'<p class=\"card\" style=\"padding:8px;background:var(--amber);border:0;margin:0 0 8px\">Nota: '+esc(o.notas)+'</p>':'')+\n        '<button class=\"p\" style=\"width:100%\" data-a=\"mover\" data-id=\"'+o.id+'\" data-s=\"'+c[2]+'\">'+c[3]+'</button></article>'}).join(\"\"):'<p class=\"mute center\" style=\"padding:20px 0\">Sin pedidos</p>')+'</div></section>'}).join(\"\")+'</div>';\n  } else {\n    var pend=S.llamadas.slice().sort(function(a,b){return a.t-b.t}), ready=S.pedidos.filter(function(o){return o.estado===\"listo\"});\n    var open={}; S.pedidos.filter(function(o){return !o.cobrado}).forEach(function(o){(open[o.mesa]=open[o.mesa]||[]).push(o)});\n    var enCocina=S.pedidos.filter(function(o){return o.estado===\"nuevo\"||o.estado===\"preparando\"}).sort(function(a,b){return a.t-b.t});\n    app.innerHTML='<h1 class=\"big\" style=\"margin-bottom:12px\">Meseros</h1><div class=\"cols\" style=\"grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr))\">'+\n      '<section class=\"col\" style=\"background:var(--red)\"><h2>Llamadas de mesas<span class=\"tag\" style=\"background:var(--card)\">'+pend.length+'</span></h2><div class=\"grid\">'+\n      (pend.length?pend.map(function(c){return '<div class=\"card row\"><div><b>'+esc(c.mesa)+'</b><div>'+CALL[c.tipo]+(c.tipo===\"cuenta\"?(c.detalle===\"separada\"?\" <b>(cuentas separadas)</b>\":\" <b>(una sola cuenta)</b>\"):\"\")+' · <span class=\"mute\">'+ago(c.t)+'</span></div></div><button class=\"p\" data-a=\"atender\" data-id=\"'+c.id+'\">Atendida</button></div>'}).join(\"\"):'<p class=\"mute\">Ninguna mesa está llamando</p>')+'</div></section>'+\n      '<section class=\"col\" style=\"background:var(--green)\"><h2>Listos para entregar<span class=\"tag\" style=\"background:var(--card)\">'+ready.length+'</span></h2><div class=\"grid\">'+\n      (ready.length?ready.map(function(o){return '<div class=\"card row'+(S.recienListos&&S.recienListos.indexOf(o.id)>=0?\" flash\":\"\")+'\"><div><b>#'+o.numero+' · '+esc(o.mesa)+'</b> '+(o.tipo===\"llevar\"?'<span class=\"tag llevar\">Para llevar</span>':'')+'<div class=\"mute\">'+items(o)+'</div></div><button class=\"p\" data-a=\"mover\" data-id=\"'+o.id+'\" data-s=\"entregado\">Entregado</button></div>'}).join(\"\"):'<p class=\"mute\">Nada pendiente de entregar</p>')+'</div></section></div>'+\n      '<h2 style=\"margin:20px 0 10px\">En cocina ahora ('+enCocina.length+')</h2><div class=\"grid\" style=\"grid-template-columns:repeat(auto-fill,minmax(min(100%,260px),1fr))\">'+\n      (enCocina.length?enCocina.map(function(o){return '<div class=\"card\"><div class=\"row\"><b>#'+o.numero+' · '+esc(o.mesa)+'</b><span class=\"tag t-'+o.estado+'\">'+LABEL[o.estado]+'</span></div>'+(o.tipo===\"llevar\"?'<span class=\"tag llevar\">Para llevar</span>':'')+'<div class=\"mute\">'+items(o)+'</div></div>'}).join(\"\"):'<p class=\"mute\">No hay pedidos en cocina</p>')+'</div>'+\n      '<h2 style=\"margin:20px 0 10px\">Cuentas abiertas por mesa</h2><div class=\"grid\" style=\"grid-template-columns:repeat(auto-fill,minmax(min(100%,260px),1fr))\">'+\n      (Object.keys(open).length?Object.keys(open).sort().map(function(t){var l=open[t];var cs={};l.forEach(function(o){(cs[o.cuenta]=cs[o.cuenta]||[]).push(o)});var nombres=Object.keys(cs).sort();\n        return '<div class=\"card\"><div class=\"row\"><h3>'+esc(t)+'</h3><b style=\"font-size:20px\">'+money(l.reduce(function(s,o){return s+o.total},0))+'</b></div>'+\n        nombres.map(function(c){var lc=cs[c];return '<div style=\"border-top:1px solid var(--line);margin-top:10px;padding-top:8px\"><div class=\"row\"><b>'+(c?\"Cuenta de \"+esc(c):\"Cuenta de la mesa\")+'</b><b>'+money(lc.reduce(function(s,o){return s+o.total},0))+'</b></div>'+\n          lc.map(function(o){return '<div class=\"row mute\" style=\"margin-top:4px\"><span>#'+o.numero+' · '+items(o)+' · '+money(o.total)+'</span><span class=\"tag t-'+o.estado+'\">'+LABEL[o.estado]+'</span></div>'}).join(\"\")+\n          '<button class=\"s\" style=\"width:100%;margin-top:8px\" data-a=\"cobrar\" data-t=\"'+esc(t)+'\" data-c=\"'+esc(c)+'\">Cobrar '+(c?\"a \"+esc(c):\"cuenta de la mesa\")+'</button></div>'}).join(\"\")+\n        (nombres.length>1?'<button class=\"p\" style=\"width:100%;margin-top:10px\" data-a=\"cobrar\" data-t=\"'+esc(t)+'\">Cobrar toda la mesa junta</button>':'')+'</div>'}).join(\"\"):'<p class=\"mute\">No hay cuentas abiertas</p>')+'</div>';\n  }\n}\nfunction ymd(d){return d.getFullYear()+\"-\"+(\"0\"+(d.getMonth()+1)).slice(-2)+\"-\"+(\"0\"+d.getDate()).slice(-2)}\nfunction deYmd(t){var p=t.split(\"-\");return new Date(+p[0],+p[1]-1,+p[2])}\nvar RANGOS=[[\"hoy\",\"Hoy\"],[\"ayer\",\"Ayer\"],[\"7\",\"7 días\"],[\"mes\",\"Este mes\"],[\"mespasado\",\"Mes pasado\"],[\"custom\",\"Elegir fechas\"]];\nfunction rango(){\n  var h=new Date();h.setHours(0,0,0,0);var D=86400000,r=S.rango||\"hoy\";\n  if(r===\"hoy\")return [h.getTime(),h.getTime()+D];\n  if(r===\"ayer\")return [h.getTime()-D,h.getTime()];\n  if(r===\"7\")return [h.getTime()-6*D,h.getTime()+D];\n  if(r===\"mes\")return [new Date(h.getFullYear(),h.getMonth(),1).getTime(),h.getTime()+D];\n  if(r===\"mespasado\")return [new Date(h.getFullYear(),h.getMonth()-1,1).getTime(),new Date(h.getFullYear(),h.getMonth(),1).getTime()];\n  return [deYmd(S.desdeStr).getTime(),deYmd(S.hastaStr).getTime()+D];\n}\nfunction cargarDashboard(){\n  if(!S.desdeStr){var h=new Date();S.hastaStr=ymd(h);h.setDate(h.getDate()-6);S.desdeStr=ymd(h)}\n  var rg=rango();\n  app.innerHTML='<p class=\"mute\">Cargando ventas…</p>';\n  call(\"dashboard\",{r:BOOT.r,pin:S.pin,desde:rg[0],hasta:rg[1]}).then(function(d){if(S.tab===\"dashboard\")renderDashboard(d,rg)}).catch(fail);\n}\nfunction cambio(a,b){if(!b)return a?'<span class=\"mute\">sin datos del periodo anterior</span>':\"\";var p=Math.round((a-b)/b*100);return '<span style=\"color:'+(p>=0?\"#15803d\":\"#b91c1c\")+';font-weight:600\">'+(p>=0?\"▲ \":\"▼ \")+Math.abs(p)+'%</span> <span class=\"mute\">vs periodo anterior</span>'}\nfunction barras(obj,fmt,orden,max){\n  var ks=Object.keys(obj);ks.sort(orden||function(a,b){return obj[b]-obj[a]});if(max)ks=ks.slice(0,max);\n  var mx=Math.max.apply(null,[1].concat(ks.map(function(k){return obj[k]})));\n  return ks.length?ks.map(function(k){return '<div class=\"hbar\"><span>'+esc(k)+'</span><i style=\"width:'+(obj[k]/mx*100)+'%\"></i><b>'+fmt(obj[k])+'</b></div>'}).join(\"\"):'<p class=\"mute\">Sin datos en este periodo</p>';\n}\nfunction htmlMeseros(lista,aten){\n  var m={};var g=function(n){return m[n]=m[n]||{tn:0,tv:0,c:0,e:0,a:0,ms:0,mt:0}};\n  lista.forEach(function(o){if(o.tomadoPor){g(o.tomadoPor).tn++;g(o.tomadoPor).tv+=o.total}if(o.cobrado&&o.cobradoPor)g(o.cobradoPor).c+=o.total;if(o.mesero&&o.estado===\"entregado\")g(o.mesero).e++});\n  Object.keys(aten).forEach(function(n){var x=aten[n];if(typeof x===\"number\")x={n:x,ms:0,conTiempo:0};g(n).a+=x.n;g(n).ms+=x.ms;g(n).mt+=x.conTiempo});\n  var ks=Object.keys(m).filter(function(n){return n!==\"Administrador\"&&n!==\"Personal\"}).sort(function(a,b){return (m[b].c+m[b].tv)-(m[a].c+m[a].tv)});\n  var mx=Math.max.apply(null,[1].concat(ks.map(function(k){return m[k].c})));\n  var mins=function(ms){var s=Math.round(ms/1000);return s<60?s+\" s\":Math.round(s/60)+\" min\"};\n  return '<section class=\"card\" style=\"margin-top:12px\"><h3>Por mesero</h3>'+(ks.length?'<div class=\"grid\" style=\"grid-template-columns:repeat(auto-fill,minmax(min(100%,240px),1fr));margin-top:8px\">'+\n    ks.map(function(k){var x=m[k];return '<div class=\"card\" style=\"background:var(--soft);border:0\"><b style=\"font-size:18px\">'+esc(k)+'</b>'+\n      '<div class=\"row\" style=\"margin-top:6px\"><span class=\"mute\">Cobró</span><b style=\"font-size:22px\">'+money(x.c)+'</b></div><i style=\"display:block;height:8px;border-radius:4px;background:var(--brand);width:'+(x.c/mx*100)+'%\"></i>'+\n      '<div class=\"row\" style=\"margin-top:6px\"><span class=\"mute\">Pedidos que tomó</span><b>'+x.tn+' · '+money(x.tv)+'</b></div>'+\n      '<div class=\"row\"><span class=\"mute\">Pedidos que entregó</span><b>'+x.e+'</b></div>'+\n      '<div class=\"row\"><span class=\"mute\">Llamadas atendidas</span><b>'+x.a+'</b></div>'+\n      '<div class=\"row\"><span class=\"mute\">Tarda en llegar a la mesa</span><b>'+(x.mt?mins(x.ms/x.mt):\"—\")+'</b></div></div>'}).join(\"\")+'</div>'\n    :'<p class=\"mute\">Aparece cuando los meseros entran con su propio PIN (pestaña Personal).</p>')+'</section>';\n}\nfunction renderDashboard(d,rg){\n  var lista=d.pedidos,cat=d.categorias||{};\n  var sales=0,paid=0,uds=0,top={},topV={},byT={},byH={},byD={},byC={},lle={n:0,v:0},aqui={n:0,v:0},sep=0;\n  var dias=Math.round((rg[1]-rg[0])/86400000);\n  lista.forEach(function(o){sales+=o.total;if(o.cobrado)paid+=o.total;byT[o.mesa]=(byT[o.mesa]||0)+o.total;if(o.cuenta)sep++;\n    var g=o.tipo===\"llevar\"?lle:aqui;g.n++;g.v+=o.total;\n    var h=new Date(o.t).getHours();var hk=(\"0\"+h).slice(-2)+\":00\";byH[hk]=(byH[hk]||0)+1;\n    var dk=new Date(o.t).toLocaleDateString(\"es-SV\",{weekday:\"short\",day:\"2-digit\",month:\"2-digit\"});byD[dk]=(byD[dk]||0)+o.total;\n    o.items.forEach(function(i){uds+=i.q;top[i.n]=(top[i.n]||0)+i.q;topV[i.n]=(topV[i.n]||0)+i.q*i.p;var c=cat[i.n]||\"Otros\";byC[c]=(byC[c]||0)+i.q*i.p})});\n  var porDia={};lista.forEach(function(o){var k=new Date(o.t);k.setHours(0,0,0,0);porDia[k.getTime()]=new Date(o.t).toLocaleDateString(\"es-SV\",{weekday:\"short\",day:\"2-digit\",month:\"2-digit\"})});\n  var ordDia=function(a,b){var ka=0,kb=0;Object.keys(porDia).forEach(function(t){if(porDia[t]===a)ka=+t;if(porDia[t]===b)kb=+t});return ka-kb};\n  var pico=Object.keys(byH).sort(function(a,b){return byH[b]-byH[a]})[0];\n  var ant=d.anterior||{};\n  var titulo=(RANGOS.filter(function(r){return r[0]===S.rango})[0]||RANGOS[0])[1];\n  var kp=[[\"Ventas totales\",money(sales),cambio(sales,ant.ventas)],[\"Pedidos\",lista.length,cambio(lista.length,ant.pedidos)],[\"Ticket promedio\",money(lista.length?sales/lista.length:0),\"\"],[\"Productos vendidos\",uds,\"\"],\n    [\"Cobrado\",money(paid),\"\"],[\"Por cobrar\",money(sales-paid),\"\"],[\"Para llevar\",lle.n+\" · \"+money(lle.v),'<span class=\"mute\">Comer aquí: '+aqui.n+\" · \"+money(aqui.v)+'</span>'],[\"Hora pico\",pico||\"—\",pico?'<span class=\"mute\">'+byH[pico]+' pedidos</span>':\"\"]];\n  app.innerHTML='<div class=\"row\" style=\"margin-bottom:8px\"><h1 class=\"big\">Dashboard</h1><span class=\"mute\">'+new Date(rg[0]).toLocaleDateString(\"es-SV\")+(dias>1?\" al \"+new Date(rg[1]-1).toLocaleDateString(\"es-SV\"):\"\")+'</span></div>'+\n  '<div class=\"cats\" style=\"padding:0 0 8px\">'+RANGOS.map(function(r){return '<button class=\"'+(r[0]===(S.rango||\"hoy\")?\"p\":\"s\")+'\" data-a=\"rango\" data-r=\"'+r[0]+'\">'+r[1]+'</button>'}).join(\"\")+'</div>'+\n  (S.rango===\"custom\"?'<form class=\"card row\" data-f=\"fechas\" style=\"justify-content:flex-start;margin-bottom:10px\"><div><label>Desde</label><input type=\"date\" name=\"desde\" value=\"'+S.desdeStr+'\" required></div><div><label>Hasta</label><input type=\"date\" name=\"hasta\" value=\"'+S.hastaStr+'\" required></div><button class=\"p\" style=\"align-self:flex-end\">Ver</button></form>':'')+\n  '<div class=\"kpis\">'+kp.map(function(k){return '<div class=\"card\"><span class=\"mute\">'+k[0]+'</span><b>'+k[1]+'</b><div style=\"font-size:13px\">'+k[2]+'</div></div>'}).join(\"\")+'</div>'+\n  htmlMeseros(lista,d.atendidas||{})+\n  '<div class=\"grid\" style=\"grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));margin-top:12px\">'+\n  '<section class=\"card\"><h3>Más vendidos (unidades)</h3>'+barras(top,function(v){return v},null,10)+'</section>'+\n  '<section class=\"card\"><h3>Lo que más dinero deja</h3>'+barras(topV,money,null,10)+'</section>'+\n  (dias>1?'<section class=\"card\"><h3>Ventas por día</h3>'+barras(byD,money,ordDia)+'</section>':'')+\n  '<section class=\"card\"><h3>Pedidos por hora</h3>'+barras(byH,function(v){return v},function(a,b){return a<b?-1:1})+'</section>'+\n  '<section class=\"card\"><h3>Ventas por categoría</h3>'+barras(byC,money)+'</section>'+\n  '<section class=\"card\"><h3>Ventas por mesa</h3>'+barras(byT,money,function(a,b){return a.localeCompare(b,\"es\",{numeric:true})})+'</section></div>'+\n  '<section class=\"card\" style=\"margin-top:12px\"><div class=\"row\"><h3>Pedidos ('+lista.length+')</h3><span class=\"mute\">'+sep+' en cuenta separada</span></div><table class=\"stack\"><thead><tr><th>#</th><th>Mesa</th><th>Fecha</th><th>Productos</th><th>Estado</th><th>Total</th></tr></thead><tbody>'+\n  (lista.slice().sort(function(a,b){return b.t-a.t}).slice(0,300).map(function(o){return '<tr><td><b>'+o.numero+'</b></td><td>'+esc(o.mesa)+(o.tipo===\"llevar\"?' <span class=\"tag llevar\">Llevar</span>':'')+(o.cuenta?'<div class=\"mute\">Cuenta: '+esc(o.cuenta)+'</div>':'')+'</td><td>'+new Date(o.t).toLocaleString(\"es-SV\",{day:\"2-digit\",month:\"2-digit\",hour:\"2-digit\",minute:\"2-digit\"})+'</td><td>'+items(o)+'</td><td><span class=\"tag t-'+o.estado+'\">'+LABEL[o.estado]+'</span>'+(o.cobrado?' <span class=\"mute\">cobrado</span>':'')+'</td><td><b>'+money(o.total)+'</b></td></tr>'}).join(\"\")||'<tr><td colspan=\"6\" class=\"mute\">Sin pedidos en este periodo</td></tr>')+\n  '</tbody></table>'+(lista.length>300?'<p class=\"mute\">Se muestran los 300 más recientes. Todos están en la hoja de cálculo.</p>':'')+'</section>';\n}\nfunction cargarAdmin(){\n  call(\"menuAdmin\",{r:BOOT.r,pin:S.pin}).then(function(d){S.adm=d;if(S.tab===\"menu\")renderMenu();else if(S.tab===\"mesas\")renderMesas()}).catch(fail);\n}\nfunction renderMenu(){\n  var d=S.adm, e=S.editando;\n  var cats=[]; d.menu.forEach(function(m){if(cats.indexOf(m.categoria)<0)cats.push(m.categoria)});\n  var form='<form class=\"card\" data-f=\"producto\" style=\"margin-bottom:12px\"><h3>'+(e&&e.id?\"Editar producto\":\"Agregar producto\")+'</h3>'+\n    '<div class=\"grid\" style=\"grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:0 12px\">'+\n    '<div><label>Nombre</label><input name=\"nombre\" required maxlength=\"80\" value=\"'+esc(e&&e.nombre)+'\"></div>'+\n    '<div><label>Categoría</label><input name=\"categoria\" list=\"cats\" maxlength=\"40\" placeholder=\"Ej. Bebidas\" value=\"'+esc(e&&e.categoria)+'\"><datalist id=\"cats\">'+cats.map(function(c){return '<option value=\"'+esc(c)+'\">'}).join(\"\")+'</datalist></div>'+\n    '<div><label>Precio ($)</label><input name=\"precio\" type=\"number\" step=\"0.01\" min=\"0\" required value=\"'+esc(e?e.precio:\"\")+'\"></div>'+\n    '<div><label>Descripción</label><input name=\"descripcion\" maxlength=\"160\" value=\"'+esc(e&&e.descripcion)+'\"></div>'+\n    '<div style=\"grid-column:1/-1\"><label>Foto (opcional: pega el enlace de una imagen)</label><input name=\"foto\" maxlength=\"500\" placeholder=\"https://…\" value=\"'+esc(e&&e.foto)+'\"></div></div>'+\n    '<div class=\"row\" style=\"justify-content:flex-start;margin-top:12px\"><button class=\"p\">'+(e&&e.id?\"Guardar cambios\":\"Agregar al menú\")+'</button>'+(e?'<button type=\"button\" class=\"s\" data-a=\"cancelarEd\">Cancelar</button>':'')+'</div></form>';\n  app.innerHTML='<div class=\"row\" style=\"margin-bottom:12px\"><h1 class=\"big\">Menú</h1><a href=\"'+esc(d.hoja)+'\" target=\"_blank\" class=\"mute\">Abrir la hoja de cálculo</a></div>'+form+\n    cats.map(function(c){return '<h3 style=\"margin:16px 0 8px\">'+esc(c)+'</h3><div class=\"grid\">'+d.menu.filter(function(m){return m.categoria===c}).map(function(m){\n      return '<div class=\"card item\" style=\"'+(m.disponible?\"\":\"opacity:.6\")+'\"><div class=\"pic\">'+(m.foto?'<img src=\"'+esc(m.foto)+'\" alt=\"\">':esc(m.nombre.charAt(0)))+'</div><div style=\"flex:1\"><b>'+esc(m.nombre)+'</b> · <b style=\"color:var(--brand2)\">'+money(m.precio)+'</b><div class=\"mute\">'+esc(m.descripcion)+'</div>'+(m.disponible?'':'<span class=\"tag t-nuevo\">Agotado</span>')+'</div>'+\n      '<div class=\"row\"><button class=\"s\" data-a=\"disp\" data-id=\"'+m.id+'\">'+(m.disponible?\"Marcar agotado\":\"Disponible\")+'</button><button class=\"s\" data-a=\"editar\" data-id=\"'+m.id+'\">Editar</button><button class=\"d\" data-a=\"borrarProd\" data-id=\"'+m.id+'\" aria-label=\"Borrar\">Borrar</button></div></div>'}).join(\"\")+'</div>'}).join(\"\");\n}\nfunction renderMesas(){\n  var d=S.adm;\n  app.innerHTML='<div class=\"row noprint\" style=\"margin-bottom:12px\"><h1 class=\"big\">Mesas y QR</h1><button class=\"p\" data-a=\"imprimir\">Imprimir los QR</button></div>'+\n  '<div class=\"card noprint\" style=\"margin-bottom:12px\"><h3>Enlaces para tu personal</h3><p class=\"mute\" style=\"margin:4px 0 8px\">Abre este enlace en la tablet de cocina y en los celulares de los meseros. Cada mesero entra con su propio PIN (los creas en la pestaña Personal). Para la tablet de cocina también sirve el PIN general: <b>'+esc(d.pinPersonal)+'</b>. No les des tu PIN de administrador.</p>'+\n  '<div class=\"copy\"><input readonly value=\"'+esc(link({r:BOOT.r}))+'\"><button class=\"s\" data-a=\"copiar\">Copiar</button></div></div>'+\n  '<form class=\"card row noprint\" data-f=\"mesa\" style=\"margin-bottom:12px;justify-content:flex-start\"><input name=\"nombre\" placeholder=\"Nombre de la nueva mesa (ej. Mesa 7, Terraza 1)\" maxlength=\"40\" required style=\"flex:1;min-width:200px\"><button class=\"p\">Agregar mesa</button></form>'+\n  '<div class=\"qrs\">'+d.mesas.map(function(m){return '<div class=\"qr\" style=\"'+(m.activa?\"\":\"opacity:.5\")+'\">'+(d.logo?'<img src=\"'+esc(d.logo)+'\" alt=\"\" style=\"height:56px;max-width:140px;object-fit:contain\">':'')+'<h3>'+esc(m.nombre)+'</h3><canvas data-qr=\"'+esc(link({r:BOOT.r,mesa:m.id}))+'\"></canvas><p style=\"margin:4px 0 0;font-weight:600\">Escanea para ver el menú y pedir</p>'+\n    '<div class=\"row noprint\" style=\"justify-content:center;margin-top:8px\"><a href=\"'+esc(link({r:BOOT.r,mesa:m.id}))+'\" target=\"_blank\">Probar</a><button class=\"s\" data-a=\"mesaActiva\" data-id=\"'+m.id+'\" data-n=\"'+esc(m.nombre)+'\" data-v=\"'+(m.activa?0:1)+'\" style=\"min-height:36px\">'+(m.activa?\"Desactivar\":\"Activar\")+'</button><button class=\"s\" data-a=\"nuevoQr\" data-id=\"'+m.id+'\" style=\"min-height:36px\">QR nuevo</button></div></div>'}).join(\"\")+'</div>';\n  dibujarQRs();\n}\nfunction cargarPersonal(){\n  app.innerHTML='<p class=\"mute\">Cargando…</p>';\n  call(\"listarPersonal\",{r:BOOT.r,pin:S.pin}).then(function(l){S.pers=l;if(S.tab===\"personal\")renderPersonal()}).catch(fail);\n}\nfunction renderPersonal(){\n  var l=S.pers.slice().sort(function(a,b){return (b.activo-a.activo)||a.nombre.localeCompare(b.nombre)});\n  app.innerHTML='<h1 class=\"big\" style=\"margin-bottom:6px\">Personal</h1><p class=\"mute\" style=\"margin:0 0 12px\">Cada mesero entra con su propio PIN. Así el dashboard muestra cuánto cobró, cuántos pedidos entregó y cuántas mesas atendió cada uno.</p>'+\n  '<form class=\"card row\" data-f=\"persona\" style=\"justify-content:flex-start;align-items:flex-end;margin-bottom:12px\"><div style=\"flex:2;min-width:180px\"><label>Nombre</label><input name=\"nombre\" required maxlength=\"40\" placeholder=\"Ej. Carlos López\"></div>'+\n  '<div style=\"flex:1;min-width:140px\"><label>Trabaja en</label><select name=\"rol\"><option value=\"mesero\">Mesero</option><option value=\"cocina\">Cocina</option></select></div><button class=\"p\">Agregar y crear PIN</button></form>'+\n  (l.length?'<div class=\"grid\" style=\"grid-template-columns:repeat(auto-fill,minmax(min(100%,280px),1fr))\">'+l.map(function(p){return '<div class=\"card\" style=\"'+(p.activo?\"\":\"opacity:.55\")+'\"><div class=\"row\"><div><h3>'+esc(p.nombre)+'</h3><span class=\"mute\">'+(p.rol===\"cocina\"?\"Cocina\":\"Mesero\")+(p.activo?\"\":\" · desactivado\")+'</span></div><div class=\"center\"><span class=\"mute\">PIN</span><br><b style=\"font-size:26px;letter-spacing:.1em\">'+esc(p.pin)+'</b></div></div>'+\n    '<div class=\"row\" style=\"justify-content:flex-start;margin-top:10px\"><button class=\"s\" data-a=\"persActiva\" data-id=\"'+p.id+'\" data-v=\"'+(p.activo?0:1)+'\">'+(p.activo?\"Desactivar\":\"Activar\")+'</button><button class=\"s\" data-a=\"persPin\" data-id=\"'+p.id+'\">PIN nuevo</button></div></div>'}).join(\"\")+'</div>'\n  :'<p class=\"mute\">Todavía no has agregado a nadie. Mientras tanto pueden usar el PIN general de personal.</p>')+\n  '<p class=\"mute\" style=\"margin-top:14px\">Si alguien deja de trabajar contigo, toca <b>Desactivar</b> y su PIN deja de funcionar. Sus ventas pasadas se quedan en el dashboard.</p>';\n}\nfunction dibujarQRs(){\n  document.querySelectorAll(\"canvas[data-qr]\").forEach(function(c){\n    if(window.QRious) new QRious({element:c,value:c.dataset.qr,size:360,padding:8});\n    else c.outerHTML='<p class=\"mute\" style=\"word-break:break-all\">'+esc(c.dataset.qr)+'</p>';\n  });\n}\n\n/* ======================= PANEL DEL DUEÑO (tú) ======================= */\nfunction iniciarDueno(){\n  S={modo:\"dueno\",clave:sessionStorage.getItem(\"mesaqr-clave\")||\"\"};\n  setNav([],\"\");\n  call(\"estadoDueno\",{}).then(function(d){\n    if(!d.tieneClave) return pantallaClave(true);\n    if(!S.clave) return pantallaClave(false);\n    cargarRestaurantes();\n  }).catch(fail);\n}\nfunction pantallaClave(nueva,msg){\n  app.innerHTML='<form class=\"narrow card\" style=\"max-width:460px;margin-top:30px\" data-f=\"'+(nueva?\"crearClave\":\"clave\")+'\"><h2>'+(nueva?\"¡MesaQR está funcionando! 🎉\":\"Panel de MesaQR\")+'</h2>'+\n  '<p>'+(nueva?\"Crea tu <b>clave de dueño</b>. Con ella vas a entrar a este panel para crear restaurantes. Guárdala bien: no se puede recuperar.\":\"Escribe tu clave de dueño.\")+'</p>'+\n  '<input id=\"clave\" type=\"password\" minlength=\"6\" required autofocus placeholder=\"Clave (mínimo 6 caracteres)\">'+(nueva?'<input id=\"clave2\" type=\"password\" minlength=\"6\" required placeholder=\"Repite la clave\" style=\"margin-top:8px\">':'')+\n  (msg?'<div class=\"err\">'+esc(msg)+'</div>':'')+'<button class=\"p\" style=\"width:100%;margin-top:12px\">'+(nueva?\"Crear clave\":\"Entrar\")+'</button></form>';\n}\nfunction cargarRestaurantes(){\n  call(\"listarRestaurantes\",{clave:S.clave}).then(function(d){S.rest=d;renderDueno()}).catch(function(e){sessionStorage.removeItem(\"mesaqr-clave\");S.clave=\"\";pantallaClave(false,e.message)});\n}\nfunction cargarResumen(){\n  call(\"resumenGlobal\",{clave:S.clave}).then(function(l){S.resumen=l;var b=$(\"#resumen\");if(b)b.innerHTML=htmlResumen()}).catch(function(e){var b=$(\"#resumen\");if(b)b.innerHTML='<p class=\"mute\">'+esc(e.message)+'</p>'});\n}\nfunction htmlResumen(){\n  var l=S.resumen;if(!l)return '<p class=\"mute\">Calculando ventas de todos tus restaurantes…</p>';\n  var t={hn:0,hv:0,mn:0,mv:0};l.forEach(function(r){t.hn+=r.hoyN;t.hv+=r.hoyV;t.mn+=r.mesN;t.mv+=r.mesV});\n  return '<div class=\"kpis\">'+[[\"Restaurantes activos\",l.length],[\"Pedidos hoy\",t.hn],[\"Ventas hoy\",money(t.hv)],[\"Pedidos este mes\",t.mn],[\"Ventas este mes\",money(t.mv)]].map(function(k){return '<div class=\"card\"><span class=\"mute\">'+k[0]+'</span><b>'+k[1]+'</b></div>'}).join(\"\")+'</div>'+\n  (l.length?'<section class=\"card\" style=\"margin-top:12px\"><h3>Por restaurante</h3><table class=\"stack\"><thead><tr><th>Restaurante</th><th>Pedidos hoy</th><th>Ventas hoy</th><th>Pedidos mes</th><th>Ventas mes</th><th>Último pedido</th></tr></thead><tbody>'+\n  l.slice().sort(function(a,b){return b.mesV-a.mesV}).map(function(r){return '<tr><td><b>'+esc(r.nombre)+'</b></td><td>'+r.hoyN+'</td><td>'+money(r.hoyV)+'</td><td>'+r.mesN+'</td><td><b>'+money(r.mesV)+'</b></td><td>'+(r.error?\"No se pudo leer\":r.ultimo?ago(r.ultimo):\"Nunca\")+'</td></tr>'}).join(\"\")+'</tbody></table></section>':'');\n}\nfunction renderDueno(){\n  var d=S.rest;\n  if(!S.resumen&&!S.resumenPedido){S.resumenPedido=true;cargarResumen()}\n  app.innerHTML='<div class=\"row\" style=\"margin-bottom:12px\"><h1 class=\"big\">Mis restaurantes</h1><a href=\"'+esc(d.control)+'\" target=\"_blank\" class=\"mute\">Hoja de control</a></div>'+\n  '<div id=\"resumen\" style=\"margin-bottom:16px\">'+htmlResumen()+'</div>'+\n  '<form class=\"card\" data-f=\"crearRest\" style=\"margin-bottom:16px\"><h3>Agregar un restaurante nuevo</h3><p class=\"mute\" style=\"margin:4px 0 0\">Se crean sus pestañas en tu hoja MesaQR, con un menú de ejemplo, sus mesas con QR y sus PIN. Tarda unos segundos.</p>'+\n  '<div class=\"row\" style=\"margin-top:8px;align-items:flex-end\"><div style=\"flex:2;min-width:200px\"><label>Nombre del restaurante</label><input name=\"nombre\" required maxlength=\"80\" placeholder=\"Ej. Pupusería La Esquina\"></div>'+\n  '<div style=\"flex:1;min-width:120px\"><label>Cantidad de mesas</label><input name=\"mesas\" type=\"number\" min=\"1\" max=\"100\" value=\"6\"></div><button class=\"p\">Crear restaurante</button></div></form>'+\n  (d.lista.length?'<div class=\"grid\">'+d.lista.slice().reverse().map(function(r){return '<div class=\"card\" style=\"'+(r.activo?\"\":\"opacity:.6\")+'\"><div class=\"row\"><div><h3>'+esc(r.nombre)+'</h3><span class=\"mute\">Creado '+esc(r.creado)+(r.activo?'':' · DESACTIVADO')+'</span></div>'+\n    '<div class=\"row\"><a href=\"'+esc(r.hoja)+'\" target=\"_blank\">Hoja</a><button class=\"s\" data-a=\"activo\" data-id=\"'+r.id+'\" data-v=\"'+(r.activo?0:1)+'\">'+(r.activo?\"Desactivar\":\"Activar\")+'</button><button class=\"s\" data-a=\"pins\" data-id=\"'+r.id+'\">Cambiar PIN</button></div></div>'+\n    '<div class=\"grid\" style=\"grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));margin-top:10px\">'+\n    '<div><label>Enlace del restaurante (admin, cocina y meseros)</label><div class=\"copy\"><input readonly value=\"'+esc(link({r:r.id}))+'\"><button class=\"s\" data-a=\"copiar\">Copiar</button></div></div>'+\n    '<div class=\"row\" style=\"justify-content:flex-start;align-items:flex-end;gap:16px\"><div><span class=\"mute\">PIN administrador</span><br><b style=\"font-size:22px\">'+esc(r.pinAdmin)+'</b></div><div><span class=\"mute\">PIN personal</span><br><b style=\"font-size:22px\">'+esc(r.pinPersonal)+'</b></div><a class=\"tag t-listo\" style=\"text-decoration:none\" href=\"'+esc(link({r:r.id}))+'\" target=\"_blank\">Abrir panel</a></div></div></div>'}).join(\"\")+'</div>'\n  :'<p class=\"mute\">Todavía no tienes restaurantes. Crea el primero arriba (puede ser uno de prueba).</p>');\n}\n\nfunction guardarNotas(){var c=$(\"#cname\"),n=$(\"#cnotes\");if(c)S.cliente=c.value;if(n)S.notasCocina=n.value}\n/* ======================= Eventos ======================= */\ndocument.addEventListener(\"input\",function(e){var tn=e.target.dataset&&e.target.dataset.tpnota;if(tn&&S.tp&&S.tp.cart[tn])S.tp.cart[tn].nota=e.target.value;var id=e.target.dataset&&e.target.dataset.nota;if(id&&S.cart&&S.cart[id])S.cart[id].nota=e.target.value;if(e.target.id===\"cname\")S.cliente=e.target.value});\ndocument.addEventListener(\"submit\",function(e){\n  var f=e.target, k=f.dataset.f; if(!k)return; e.preventDefault();\n  var btn=f.querySelector(\"button:not([type=button])\"); busy(btn,true);\n  var v=function(n){return f.elements[n]?f.elements[n].value:\"\"};\n  var listo=function(){busy(btn,false)};\n  if(k===\"pin\"){S.pin=$(\"#pin\").value.trim();call(\"entrar\",{r:BOOT.r,pin:S.pin}).then(function(d){store(\"pin-\"+BOOT.r,S.pin);entrado(d)}).catch(function(err){pantallaPin(err.message)})}\n  else if(k===\"crearClave\"){if($(\"#clave\").value!==$(\"#clave2\").value){listo();return toast(\"Las dos claves no son iguales\")}\n    var c=$(\"#clave\").value;call(\"crearClave\",{clave:c}).then(function(){S.clave=c;sessionStorage.setItem(\"mesaqr-clave\",c);cargarRestaurantes()}).catch(function(err){pantallaClave(true,err.message)})}\n  else if(k===\"clave\"){S.clave=$(\"#clave\").value;sessionStorage.setItem(\"mesaqr-clave\",S.clave);cargarRestaurantes()}\n  else if(k===\"crearRest\"){btn.textContent=\"Creando… (unos segundos)\";call(\"crearRestaurante\",{clave:S.clave,nombre:v(\"nombre\"),mesas:v(\"mesas\")}).then(function(){toast(\"¡Restaurante creado!\");S.resumen=null;S.resumenPedido=false;cargarRestaurantes()}).catch(function(err){listo();btn.textContent=\"Crear restaurante\";toast(err.message)})}\n  else if(k===\"producto\"){var e0=S.editando||{};call(\"guardarProducto\",{r:BOOT.r,pin:S.pin,producto:{id:e0.id||\"\",nombre:v(\"nombre\"),categoria:v(\"categoria\"),precio:v(\"precio\"),descripcion:v(\"descripcion\"),foto:v(\"foto\"),disponible:e0.id?e0.disponible:true,orden:e0.orden||0}})\n    .then(function(){toast(\"Guardado\");S.editando=null;cargarAdmin()}).catch(function(err){listo();toast(err.message)})}\n  else if(k===\"fechas\"){if(v(\"hasta\")<v(\"desde\")){listo();return toast(\"La fecha final va después de la inicial\")}S.desdeStr=v(\"desde\");S.hastaStr=v(\"hasta\");cargarDashboard()}\n  else if(k===\"persona\"){call(\"guardarPersona\",{r:BOOT.r,pin:S.pin,nombre:v(\"nombre\"),rol:v(\"rol\")}).then(function(){toast(\"Listo, ya tiene su PIN\");cargarPersonal()}).catch(function(err){listo();toast(err.message)})}\n  else if(k===\"mesa\"){call(\"guardarMesa\",{r:BOOT.r,pin:S.pin,nombre:v(\"nombre\")}).then(function(){toast(\"Mesa agregada\");cargarAdmin()}).catch(function(err){listo();toast(err.message)})}\n});\ndocument.addEventListener(\"click\",function(e){\n  var el=e.target.closest(\"[data-a]\"); if(!el) return;\n  var d=el.dataset, a=d.a;\n  if(a===\"cerrar\"&&e.target.closest(\"[data-stop]\")&&!e.target.closest(\"button\")) return;\n  if(a===\"tab\") return abrirTab(d.t);\n  if(a===\"cat\"){S.cat=d.c;renderCliente()}\n  else if(a===\"add\"){var q=Math.max(0,Math.min(50,((S.cart[d.i]&&S.cart[d.i].qty)||0)+ +d.d));S.cart[d.i]={qty:q,nota:(S.cart[d.i]&&S.cart[d.i].nota)||\"\"};renderCliente()}\n  else if(a===\"abrir\"){S.sheet=true;renderCliente()}\n  else if(a===\"tipo\"){S.tipo=d.v;guardarNotas();renderCliente()}\n  else if(a===\"sep\"){S.separada=d.v===\"1\";store(\"sep-\"+BOOT.mesa,d.v);guardarNotas();renderCliente();if(S.separada&&!S.cliente)$(\"#cname\").focus()}\n  else if(a===\"pedirCuenta\"){S.pideCuenta=true;renderCliente()}\n  else if(a===\"cerrarCuenta\"){if(e.target.closest(\"[data-stop]\")&&!e.target.closest(\"button\"))return;S.pideCuenta=false;renderCliente()}\n  else if(a===\"cerrar\"){S.sheet=false;renderCliente()}\n  else if(a===\"enviar\"){\n    var its=Object.keys(S.cart).filter(function(id){return S.cart[id].qty>0}).map(function(id){return {id:id,qty:S.cart[id].qty,nota:S.cart[id].nota||\"\"}});\n    if(!its.length)return;\n    if(S.separada&&!$(\"#cname\").value.trim()){$(\"#cname\").focus();return toast(\"Escribe tu nombre para la cuenta separada\")}\n    store(\"nombre\",$(\"#cname\").value.trim());S.cliente=$(\"#cname\").value.trim();\n    el.disabled=true; el.textContent=\"Enviando…\";\n    call(\"pedir\",{r:BOOT.r,mesa:BOOT.mesa,items:its,cliente:$(\"#cname\").value,notas:$(\"#cnotes\").value,tipo:S.tipo,separada:S.separada}).then(function(res){\n      S.cart={};S.sheet=false;S.notasCocina=\"\";toast(\"¡Pedido #\"+res.numero+\" enviado a cocina!\"+(S.tipo===\"llevar\"?\" (para llevar)\":\"\"));S.tipo=\"mesa\";\n      return call(\"misPedidos\",{r:BOOT.r,mesa:BOOT.mesa}).then(function(p){S.d.pedidos=p}).catch(function(){});\n    }).then(renderCliente).catch(function(err){el.disabled=false;el.textContent=\"Enviar pedido a cocina\";toast(err.message)});\n  }\n  else if(a===\"llamar\"){el.disabled=true;if(S.pideCuenta){S.pideCuenta=false;renderCliente()}call(\"llamar\",{r:BOOT.r,mesa:BOOT.mesa,tipo:d.t,detalle:d.det||\"\"}).then(function(){toast(d.t===\"cuenta\"?\"Le avisamos al mesero que quieres la cuenta\":\"El mesero viene en camino\")}).catch(function(err){toast(err.message)}).then(function(){el.disabled=false})}\n  else if(a===\"mover\"){el.disabled=true;var o=S.pedidos.filter(function(x){return x.id===d.id})[0];if(o)o.estado=d.s;renderTablero();call(\"mover\",{r:BOOT.r,pin:S.pin,id:d.id,estado:d.s}).catch(function(err){toast(err.message)}).then(function(){S.version=\"\";cargarTablero()})}\n  else if(a===\"atender\"){S.llamadas=S.llamadas.filter(function(x){return x.id!==d.id});renderTablero();call(\"atender\",{r:BOOT.r,pin:S.pin,id:d.id}).catch(function(err){toast(err.message)}).then(function(){S.version=\"\";cargarTablero()})}\n  else if(a===\"cobrar\"){el.disabled=true;var cobro={r:BOOT.r,pin:S.pin,mesa:d.t};if(d.c!==undefined)cobro.cuenta=d.c;call(\"cobrar\",cobro).then(function(){toast(d.c?\"Cuenta de \"+d.c+\" cobrada\":\"Cuenta de \"+d.t+\" cobrada\");S.version=\"\";cargarTablero()}).catch(function(err){el.disabled=false;toast(err.message)})}\n  else if(a===\"rango\"){S.rango=d.r;cargarDashboard()}\n  else if(a===\"editar\"){S.editando=S.adm.menu.filter(function(m){return m.id===d.id})[0];renderMenu();scrollTo(0,0)}\n  else if(a===\"cancelarEd\"){S.editando=null;renderMenu()}\n  else if(a===\"disp\"){var m=S.adm.menu.filter(function(x){return x.id===d.id})[0];m.disponible=!m.disponible;renderMenu();call(\"guardarProducto\",{r:BOOT.r,pin:S.pin,producto:m}).catch(function(err){toast(err.message);cargarAdmin()})}\n  else if(a===\"borrarProd\"){if(el.dataset.ok!==\"1\"){el.dataset.ok=\"1\";el.textContent=\"¿Seguro?\";return}el.disabled=true;call(\"borrarProducto\",{r:BOOT.r,pin:S.pin,id:d.id}).then(function(){toast(\"Producto borrado\");cargarAdmin()}).catch(function(err){toast(err.message)})}\n  else if(a===\"mesaActiva\"){el.disabled=true;call(\"guardarMesa\",{r:BOOT.r,pin:S.pin,id:d.id,nombre:d.n,activa:d.v===\"1\"}).then(cargarAdmin).catch(function(err){toast(err.message)})}\n  else if(a===\"nuevoQr\"){if(el.dataset.ok!==\"1\"){el.dataset.ok=\"1\";el.textContent=\"¿Seguro? El QR viejo dejará de funcionar\";return}el.disabled=true;call(\"nuevoQrMesa\",{r:BOOT.r,pin:S.pin,id:d.id}).then(function(){toast(\"QR nuevo listo: imprímelo\");cargarAdmin()}).catch(function(err){toast(err.message)})}\n  else if(a===\"imprimir\"){window.print()}\n  else if(a===\"voy\"||a===\"voyTomar\"){var cl=S.alarma.filter(function(x){return x.id===d.id})[0];S.alarma=S.alarma.filter(function(x){return x.id!==d.id});pintarAlarma();\n    S.llamadas=(S.llamadas||[]).filter(function(x){return x.id!==d.id});call(\"atender\",{r:BOOT.r,pin:S.pin,id:d.id}).catch(function(err){toast(err.message)}).then(function(){S.version=\"\";cargarTablero()});\n    if(a===\"voyTomar\"){S.tp=null;abrirTab(\"tomar\");var elegir=function(){var m=S.tpData&&S.tpData.mesas.filter(function(x){return x.nombre===d.m})[0];if(m){S.tp.mesa=m.id;renderTomar()}else if(!S.tpData)setTimeout(elegir,400)};elegir()}\n    else if(S.tab===\"meseros\")renderTablero()}\n  else if(a===\"silenciar\"){S.alarma=[];pintarAlarma()}\n  else if(a===\"tpMesa\"){S.tp.mesa=d.id;renderTomar();scrollTo(0,0)}\n  else if(a===\"tpCambiar\"){S.tp.mesa=null;renderTomar()}\n  else if(a===\"tpRecargar\"){S.tpData=null;cargarTomar()}\n  else if(a===\"tpCat\"){S.tp.cat=d.c;renderTomar()}\n  else if(a===\"tpAdd\"){var cur=S.tp.cart[d.i]||{qty:0,nota:\"\"};cur.qty=Math.max(0,Math.min(50,cur.qty+ +d.d));S.tp.cart[d.i]=cur;renderTomar()}\n  else if(a===\"tpAbrir\"){S.tp.sheet=true;renderTomar()}\n  else if(a===\"tpCerrar\"){if(e.target.closest(\"[data-stop]\")&&!e.target.closest(\"button\"))return;guardarTp();S.tp.sheet=false;renderTomar()}\n  else if(a===\"tpTipo\"){guardarTp();S.tp.tipo=d.v;renderTomar()}\n  else if(a===\"tpSep\"){guardarTp();S.tp.sep=d.v===\"1\";renderTomar()}\n  else if(a===\"tpEnviar\"){guardarTp();var tp=S.tp;\n    var its=Object.keys(tp.cart).filter(function(id){return tp.cart[id].qty>0}).map(function(id){return {id:id,qty:tp.cart[id].qty,nota:tp.cart[id].nota||\"\"}});\n    if(!its.length)return;if(tp.sep&&!tp.cliente.trim()){$(\"#tpcliente\").focus();return toast(\"Escribe el nombre para la cuenta separada\")}\n    el.disabled=true;el.textContent=\"Enviando…\";\n    call(\"pedirMesero\",{r:BOOT.r,pin:S.pin,mesa:tp.mesa,items:its,cliente:tp.cliente,notas:tp.notas,tipo:tp.tipo,separada:tp.sep}).then(function(res){\n      toast(\"¡Pedido #\"+res.numero+\" enviado a cocina!\");S.tp={mesa:null,cart:{},tipo:\"mesa\",sep:false,cliente:\"\",notas:\"\",cat:\"Todo\",sheet:false};S.version=\"\";cargarTablero();renderTomar();scrollTo(0,0);\n    }).catch(function(err){el.disabled=false;el.textContent=\"Enviar a cocina\";toast(err.message)})}\n  else if(a===\"quitarLogo\"){if(el.dataset.ok!==\"1\"){el.dataset.ok=\"1\";el.textContent=\"¿Seguro?\";return}call(\"guardarLogo\",{r:BOOT.r,pin:S.pin,logo:\"\"}).then(function(){S.logo=\"\";ponerLogo($(\"#logo\").textContent,\"\");renderAjustes();toast(\"Logo quitado\")}).catch(function(err){toast(err.message)})}\n  else if(a===\"persActiva\"||a===\"persPin\"){\n    if(a===\"persPin\"&&el.dataset.ok!==\"1\"){el.dataset.ok=\"1\";el.textContent=\"¿Seguro? El PIN viejo deja de servir\";return}\n    var pp=S.pers.filter(function(x){return x.id===d.id})[0];el.disabled=true;\n    call(\"guardarPersona\",{r:BOOT.r,pin:S.pin,id:pp.id,nombre:pp.nombre,rol:pp.rol,activo:a===\"persActiva\"?d.v===\"1\":pp.activo,nuevoPin:a===\"persPin\"}).then(cargarPersonal).catch(function(err){el.disabled=false;toast(err.message)})}\n  else if(a===\"copiar\"){var inp=el.parentNode.querySelector(\"input\");inp.select();var ok=false;try{ok=document.execCommand(\"copy\")}catch(x){}if(!ok&&navigator.clipboard)navigator.clipboard.writeText(inp.value);toast(\"Enlace copiado\")}\n  else if(a===\"activo\"){el.disabled=true;call(\"editarRestaurante\",{clave:S.clave,id:d.id,activo:d.v===\"1\"}).then(cargarRestaurantes).catch(function(err){toast(err.message)})}\n  else if(a===\"pins\"){if(el.dataset.ok!==\"1\"){el.dataset.ok=\"1\";el.textContent=\"¿Seguro? Cambia ambos PIN\";return}el.disabled=true;call(\"editarRestaurante\",{clave:S.clave,id:d.id,nuevosPins:true}).then(function(){toast(\"PIN nuevos creados\");cargarRestaurantes()}).catch(function(err){toast(err.message)})}\n});\n\nif(BOOT.r&&BOOT.mesa) iniciarCliente();\nelse if(BOOT.r) iniciarPersonal();\nelse iniciarDueno();\n})();\n</script>\n</body>\n</html>\n";
