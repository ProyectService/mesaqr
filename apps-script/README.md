# MesaQR · versión Google Apps Script

- `Codigo.gs`: el archivo único que se pega en script.google.com (generado).
- `server.gs` + `index.html`: fuentes. Después de editarlas, corre `node build.js` para regenerar `Codigo.gs`.

Instalación: un proyecto nuevo en script.google.com/create, pegar `Codigo.gs`, guardar e
Implementar → Nueva implementación → Aplicación web (Ejecutar como: Yo, Acceso: Cualquier usuario).
Al abrir la URL `/exec` se crea la clave de dueño y desde ahí se crean los restaurantes
(cada uno con su propia hoja de cálculo en Drive).
