# MesaQR · versión Google Apps Script

- `Codigo.gs`: el archivo único que se pega en script.google.com (generado).
- `server.gs` + `index.html`: fuentes. Después de editarlas, corre `node build.js` para regenerar `Codigo.gs`.

Instalación: hoja nueva (sheets.new) > Extensiones > Apps Script, pegar `Codigo.gs`, ejecutar `instalar` e
Implementar → Nueva implementación → Aplicación web (Ejecutar como: Yo, Acceso: Cualquier usuario).
Al abrir la URL `/exec` se crea la clave de dueño y desde ahí se crean los restaurantes
(cada uno con sus pestañas "<id> Menu/Mesas/Pedidos/Llamadas/Personal" en la misma hoja).
