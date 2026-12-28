# Organigrama interactivo

Sitio web estático (HTML + JavaScript, sin servidor ni base de datos) pensado para publicarse con **GitHub Pages**.

## Publicarlo por primera vez
1. En GitHub crea un repositorio nuevo (por ejemplo `organigrama`).
2. Sube todo el contenido de esta carpeta: `index.html`, `app.js`, `app.css`, `README.md`, y las carpetas `data` y `photos`.
   (Add file → Upload files → arrastra los archivos y carpetas → Commit changes.)
3. En el repositorio: **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main` / `(root)` → Save**.
4. En uno o dos minutos tu organigrama estará en `https://TU-USUARIO.github.io/organigrama/`.

> Ojo: en GitHub gratuito, Pages solo funciona con repositorios **públicos**, y cualquiera con el enlace podrá ver nombres, puestos y fotos. Si el organigrama es interno, usa una cuenta/plan que permita Pages privado, o no publiques datos sensibles.

## Actualizarlo (modo administrador)
1. Abre tu sitio con `#admin` al final de la dirección: `https://TU-USUARIO.github.io/organigrama/#admin`
   (también funciona abriendo `index.html` desde tu computadora).
2. Haz los cambios: importar tu Excel, agregar/editar/eliminar personas, arrastrar tarjetas para cambiar de jefe, subir fotos.
3. Pulsa **Descargar paquete para GitHub**. Se baja un `.zip` con la carpeta `data` (y `photos` si hay fotos nuevas).
4. En el repositorio: Add file → Upload files → arrastra esas carpetas → Commit changes. En 1–2 minutos el sitio muestra los cambios.

Quien abra el sitio sin `#admin` solo ve el organigrama (buscar, expandir, contraer). El modo administrador **no permite cambiar el sitio publicado**: solo GitHub, con tu cuenta, puede hacerlo. Mientras no subas el paquete, tus cambios viven solo en tu navegador.

## Excel
Columnas: `ID`, `Nombre`, `Puesto`, `ID Jefe` (vacío para la persona de más arriba). También se acepta el nombre del jefe en lugar de su ID.
Botones del modo administrador: Importar Excel, Exportar Excel, Plantilla, Pegar tabla y Copiar tabla.

## Fotos
- Una por persona: clic en la tarjeta → Subir foto, o arrastra la imagen sobre la tarjeta.
- Varias a la vez: **Subir fotos** y elige los archivos. Se asignan por el nombre del archivo: el ID de empleado (`124668.jpg`) o el nombre exacto (`Roberto CAMACHO.jpg`).
- Las fotos se recortan cuadradas y se reducen a 256 px. Quien no tiene foto muestra sus iniciales.
