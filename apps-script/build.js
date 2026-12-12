const fs=require('fs');
const s=fs.readFileSync(__dirname+'/server.gs','utf8'), h=fs.readFileSync(__dirname+'/index.html','utf8');
const out=s+"\n/* ===== Pantallas (no editar esta línea larga) ===== */\nvar HTML_APP = "+JSON.stringify(h)+";\n";
fs.writeFileSync(__dirname+'/Codigo.gs',out); console.log(out.length);
