# alex estudio · portafolio

Sitio estático del portafolio de alex estudio: Alaska, Maleza y CROMIA contados con el scroll. El logo se derrite en la portada, cada proyecto se vierte en pantalla y se derrite hacia el siguiente, y al final el logo se enfría de neón a lila.

- `public/index.html`: la página.
- `public/estilos.css`: estilos y animaciones. Las animaciones ligadas al scroll usan animaciones de CSS guiadas por el desplazamiento (Chrome, Edge y Safari recientes); en los navegadores que no las tienen se ve la versión quieta, con todo visible.
- `public/fluido.js`: desplazamiento suave con inercia para rueda y trackpad. En pantallas táctiles y con teclado el desplazamiento es el normal.
- `public/media/`: capturas en WebP e imagen para compartir en redes (`og.jpg`).

Si el sistema pide reducir el movimiento, la página se queda quieta.

No necesita dependencias, compilación ni variables de entorno.

## Vercel

`vercel.json` selecciona el preset **Other**, deja la compilación vacía y sirve `public/`. En el proyecto de Vercel, **Root Directory** debe ser `Alex-Estudio-Vercel`.

## Vista local

Desde la carpeta Alex-Estudio-Vercel, ejecuta:

    python3 -m http.server 8000 --bind 127.0.0.1 --directory public

y abre http://127.0.0.1:8000.

## Pendiente

- Cambiar `[TU CORREO]` en `public/index.html` por el correo de contacto.
