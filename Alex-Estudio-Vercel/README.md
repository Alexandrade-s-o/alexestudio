# Alex Estudio · Tres mundos

Portafolio estático con Maleza, Alaska y Casa Azul. Incluye el recorrido 3D, el óleo de Alaska en cielo y muros y la optimización del desplazamiento móvil. No necesita dependencias ni variables de entorno. El formulario descarga un brief en el equipo: no envía datos a ningún servidor.

## Importar en Vercel

1. Descomprime el ZIP y sube **el contenido de Alex-Estudio-Vercel** a la raíz de un repositorio nuevo de GitHub. Deben verse juntos vercel.json y public/.
2. En Vercel, elige **Add New → Project** e importa ese repositorio como un proyecto nuevo. En **Root Directory**, conserva la raíz de dicho repositorio, no la carpeta public.
3. La configuración incluida selecciona el preset **Other**, deja el comando de compilación vacío y sirve public/. No necesitas configurar variables de entorno.
4. Al decidir publicar, usa primero la dirección asignada por Vercel para probar los tres mundos en un teléfono. No conectes alexestudio.art hasta revisar el resultado. Si la vista no debe ser pública, revisa Deployment Protection antes de crear el despliegue.

Guía oficial: https://vercel.com/docs/builds/configure-a-build

## Vista local

Desde la carpeta Alex-Estudio-Vercel, ejecuta: python3 -m http.server 8000 --bind 127.0.0.1 --directory public

Abre http://127.0.0.1:8000 en el navegador. Si WebGL no está disponible o el dispositivo solicita movimiento reducido, se muestra la versión sin recorrido 3D.

## Créditos

Los retratos al óleo son obra de Alaska. Las imágenes de Maleza y las capturas de los tres sitios provienen del portafolio de Alex Estudio. Los planos son elementos conceptuales de Casa Azul para el recorrido, no documentación arquitectónica del inmueble.
