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
