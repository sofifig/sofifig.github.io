# Portafolio Sofía Figueroa

Sitio estático de una sola página. No necesita compilación: `index.html` más la carpeta `img/`.

## Publicar en GitHub Pages

1. Copia `index.html` y la carpeta `img/` a la raíz del repositorio (reemplazan al sitio anterior; las carpetas `css/` y `js/` antiguas ya no se usan).
2. Haz commit y push a la rama que publica Pages.

## Ver en local

Abre `index.html` con doble clic, o desde esta carpeta:

    python3 -m http.server 8000

## Datos que faltan

En la sección Contacto hay tres recuadros punteados (mail, LinkedIn, CV en PDF). Busca `class="falta"` en `index.html` y reemplaza cada uno por el dato real.

## Imágenes

Cada lámina tiene dos tamaños: `-m.webp` (hasta 900 px) y `-l.webp` (hasta 2000 px). El contenido de los proyectos está en el bloque `var PROYECTOS` dentro de `index.html`.
