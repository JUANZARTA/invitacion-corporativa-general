# Invitación corporativa general — Summit Tech 2026

Plantilla estática de Golden Panda (HTML + CSS + JS clásico). Se abre con doble clic en `index.html` (también `file://`), sin servidor, sin build y sin npm. Rutas relativas y scripts clásicos con `defer`.

## Animaciones de scroll

Archivos: `css/animaciones.css`, `css/escenas.css`, `js/animaciones.js`, `js/escenas.js` (~55 KB propios, sin contar GSAP 3.12.5 + ScrollTrigger desde cdnjs con SRI).

| Animación | Qué hace |
|---|---|
| Apertura | Sobre/tarjeta ejecutiva con sello hexagonal. Solo el gesto de abrir (esta plantilla no tiene música). Textos tomados de la portada. |
| Escena fijada | La portada se fija (pin + scrub): el titular sube y aparecen la frase de "Acerca", fecha, hora y lugar reales. Solo si la pantalla alcanza (escritorio >= 800 px de alto, celular >= 700 px). |
| Parallax | Hexágonos, anillos, rombos, cruces, puntos y destellos finos al fondo de cada sección, solo `transform`. |
| Tablero de días | El "N días para el evento" de la portada se voltea de N+1 a N al abrir la invitación (la plantilla no trae cuenta regresiva en vivo). |
| Destellos | Confeti muy contenido (10–20 partículas, láminas finas y destellos, colores de la paleta) al abrir el sobre y al pulsar "Confirmar registro por WhatsApp". |
| Transiciones | Titular por letras con barrido de luz, títulos por palabras, separadores de línea con hexágono que se dibujan, agenda con línea y puntos, tarjetas de speakers, galería con profundidad, mapa por máscara, línea de escaneo en el QR, planes. |

## Interruptores

- `js/animaciones.js`: `ANIMACIONES_ACTIVAS` (false = invitación estática como antes).
- `js/escenas.js`: `APERTURA`, `ESCENAS`, `PARALLAX`, `FLIP`, `CONFETI`, `TRANSICIONES`. Cada uno apaga solo su bloque.

## Fallbacks

- Sin JS, sin GSAP (CDN caído) o con GSAP tardío (> 6 s): no se agrega `html.anim-on`, la apertura se quita (vigilante en el `<head>` a los 4.5 s) y todo se ve completo con el sistema `.reveal` original.
- `prefers-reduced-motion`: sin apertura, sin animaciones GSAP; capas decorativas ocultas.
- Modo ahorro / gama baja (`saveData`, <= 2 GB, <= 2 núcleos): sin escena fijada, sin desenfoques, 1 forma de parallax, confeti mínimo.
- Al girar el celular o cambiar el ancho, los bloques con `gsap.matchMedia` se reconstruyen y ScrollTrigger se recalcula.
- Si una animación lanza un error, `animaciones.js` deshace todo y deja la invitación visible.

## Integración con lo existente

- El sistema `.reveal` (IntersectionObserver de `main.js`) sigue ahí: con `html.anim-on` se anula por CSS y GSAP lo reemplaza elemento por elemento; sin `anim-on` funciona igual que antes.
- El canvas de red de la portada y el resto de `main.js` no se tocaron. Con `anim-on`, `#hero` usa `min-height: 100svh` para poder fijarse en celular.
- Aviso previo (no tocado): `GALLERY_SRCS` en `main.js` apunta a `Fotos/img (n).png` pero la carpeta real es `img/fotos/`; el lightbox puede no cargar en servidores sensibles a mayúsculas.

## Reutilizar en otra plantilla

1. Copiar los 4 archivos y enlazarlos (ver el final de `index.html`: `escenas.js`, GSAP, ScrollTrigger y `animaciones.js`, todos `defer`, en ese orden) y el vigilante del `<head>`.
2. Copiar el bloque `#intro` y el sprite de símbolos `i-*` del inicio del `<body>`.
3. Ajustar selectores: portada (`#hero`, `.hero-title`, `.hero-meta-item`, `.hero-type`), secciones por id en `animaciones.js` y en `PXD`/lista de separadores de `escenas.js`.
4. Colores: solo variables de `:root` (`--clr-*`, `--bg-*`); el confeti lee `--clr-cyan`, `--clr-cyan-bright`, `--clr-white`, `--clr-platinum`, `--clr-gold`.
