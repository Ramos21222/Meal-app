# Front end: Planificador de recetas (Parte 3)

Interfaz web que consume la API REST de este proyecto con **AJAX (`fetch`) y JSON**.
Está hecha con HTML, CSS y JavaScript sin frameworks ni librerías de terceros, y la
sirve el mismo servidor Express desde la carpeta `public/`.

Autor: Héctor Ramos

## Cómo abrirla

1. Levanta la base de datos y el servidor como dice el `README.md` (`npm start`).
2. Abre **http://localhost:3000** en el navegador.

No abras `index.html` con doble clic ni con Live Server: la app llama a `/api/...` en el
mismo origen que la sirvió. Abrirla desde otro origen rompería esas llamadas, y la
política de seguridad (CSP) solo permite hablar con el propio servidor.

## Estructura

```
public/
  index.html            estructura de las 4 pantallas y los diálogos (sin JS ni CSS inline)
  css/estilos.css       todos los estilos (diseño responsive, impresión, movimiento reducido)
  fonts/                fuentes auto-hospedadas (licencia OFL, incluida)
  favicon.svg
  js/
    app.js              punto de entrada y enrutador por hash (#plan, #lista/3, #recetas...)
    api.js              capa AJAX: toda petición a la API pasa por aquí
    config.js           usuario actual, tiempo límite, espera de búsqueda
    dom.js              creación SEGURA del DOM (sin innerHTML), formatos de número y fecha
    validacion.js       reglas de validación del lado del cliente
    formularios.js      mensajes de error accesibles, resumen de errores, contador de caracteres
    ui.js               avisos, diálogo de confirmación, estado "enviando", indicador de conexión
    datos.js            caché en memoria de recetas, ingredientes y categorías
    almacen.js          planes recientes en localStorage (solo número y fechas, validados)
    vistas/
      plan.js           Plan semanal
      lista.js          Lista de compra
      recetas.js        Recetas (búsqueda, detalle, crear, editar, eliminar)
      catalogo.js       Ingredientes y categorías
```

## Pantallas y endpoints

| Pantalla | Qué permite | Endpoints |
|---|---|---|
| Plan semanal (`#plan`) | Elegir una receta por día en un rango de hasta 7 días y crear el plan. Al crearlo abre su lista de compra. | `GET /api/recetas`, `POST /api/planes` |
| Lista de compra (`#lista/:id`) | Ver los ingredientes sumados por categoría, marcarlos como comprados al instante, ver el progreso, imprimir. Guarda los planes recientes en el navegador. | `GET /api/planes/:id/lista-compra`, `PATCH /api/lista-compra-items/:id` |
| Recetas (`#recetas`) | Buscar mientras se escribe, filtrar por categoría de ingrediente, ver el detalle, crear, editar y eliminar con confirmación. | `GET /api/recetas?q=&categoria=`, `GET/PUT/DELETE /api/recetas/:id`, `POST /api/recetas` |
| Ingredientes (`#ingredientes`) | Añadir, editar, filtrar y eliminar ingredientes; añadir y eliminar categorías. | `GET/POST /api/categorias`, `DELETE /api/categorias/:id`, `GET/POST /api/ingredientes`, `PUT/DELETE /api/ingredientes/:id` |
| Cabecera | Indicador de conexión con la API y botón para reintentar. | `GET /api/health` |

## Capa AJAX (`js/api.js`)

- `fetch` con `Accept: application/json`; los cuerpos se envían con `JSON.stringify`.
- Solo permite rutas `/api/` del mismo origen; los parámetros van con `URLSearchParams`.
- Los IDs se validan como enteros positivos **antes** de armar la URL.
- Tiempo límite de 10 s con `AbortController`; las búsquedas viejas se cancelan para que
  una respuesta lenta nunca pise a la más reciente.
- Solo acepta respuestas JSON y maneja `204 No Content`.
- Convierte cualquier falla en un `ApiError` (código + mensaje + errores por campo). Los
  400 con `details` se muestran junto a cada campo; los 5xx muestran un mensaje genérico.
- Avisa a la cabecera si la API responde o no (indicador "Conectado / Sin conexión").

## Validaciones de UX

**Cuándo se avisa**

1. Mientras se escribe por primera vez no aparecen errores.
2. Al salir del campo se valida y el mensaje explica cómo corregir el dato.
3. Si el campo ya tenía error, se revalida con cada tecla y el mensaje desaparece apenas
   el dato es válido.
4. Al enviar: resumen de errores al inicio del formulario, foco en el primer campo con
   error y **no se envía nada** a la API.
5. Si aun así el servidor responde 400, sus errores se muestran en los campos.

Cada error usa texto, borde y `aria-invalid` (no solo color), está enlazado con
`aria-describedby` y lo anuncian los lectores de pantalla. Los botones muestran
"Guardando…" y bloquean el doble envío. Cerrar un formulario con cambios sin guardar
pide confirmación.

**Qué se revisa** (los límites salen del esquema de la base de datos)

| Dato | Regla | Origen |
|---|---|---|
| Nombre de receta | Obligatorio, hasta 150 caracteres, lista blanca de caracteres | `VARCHAR(150)` |
| Nombre de ingrediente / categoría | Obligatorio, hasta 100 / 60 caracteres, sin duplicados (sin importar mayúsculas ni tildes) | `VARCHAR`, `UNIQUE` |
| Descripción | Opcional, hasta 2,000 caracteres | validación del backend |
| Tiempo | Entero de 1 a 1,440 minutos | `INT`, `CHECK > 0` |
| Porciones | Entero de 1 a 100 | `INT`, `CHECK > 0` |
| Calorías | Entero de 0 a 20,000 | `INT`, `CHECK >= 0` |
| Cantidad | Mayor que 0, hasta 999,999.99, 2 decimales; acepta fracciones (`1/2`, `1 1/2`) | `DECIMAL(8,2)` |
| Unidad | Obligatoria, hasta 20 caracteres | `VARCHAR(20)` |
| Ingredientes de una receta | Al menos uno y sin repetir; las filas vacías se ignoran | `PRIMARY KEY (id_receta, id_ingrediente)` |
| Fechas del plan | Fechas que existan; la final no antes de la inicial; máximo 7 días | `CHECK (fecha_fin >= fecha_inicio)` |
| Número de plan | Solo dígitos, dentro del rango de un `INT` | `SERIAL` |

La validación del navegador es para la experiencia de uso. La barrera de seguridad real
sigue siendo el servidor, que vuelve a validar todo.

## Seguridad del front end

| Riesgo | Medida | Dónde |
|---|---|---|
| XSS por datos de la API | Todo dato se inserta como texto (`textContent`, nodos de texto). No se usa `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval` ni `new Function`. | `js/dom.js` |
| Atributos o enlaces peligrosos | El ayudante `el()` solo acepta atributos de una lista blanca; los eventos deben ser funciones y los `href` solo pueden ser rutas internas `#...`. | `js/dom.js` |
| Scripts inyectados | CSP: `script-src 'self'`, `style-src 'self'`, `object-src 'none'`, `base-uri 'none'`; sin código inline, sin `eval`, sin CDNs. | `middleware/securityHeaders.js` y `<meta>` en `index.html` |
| XSS en el DOM | Trusted Types (`require-trusted-types-for 'script'`): el navegador bloquea `innerHTML` y similares (Chrome y Edge). | CSP |
| Fuga de datos | `connect-src 'self'`, `Referrer-Policy: no-referrer`, mismo origen, sin CORS, `credentials: "same-origin"`. | CSP y `js/api.js` |
| Clickjacking | `frame-ancestors 'none'` y `X-Frame-Options: DENY`. | `middleware/securityHeaders.js` |
| Archivos interpretados con otro tipo | `X-Content-Type-Options: nosniff`. | `middleware/securityHeaders.js` |
| URL o localStorage manipulados | Rutas validadas con una lista blanca; lo leído de localStorage se valida y solo se guardan número y fechas de planes. | `js/app.js`, `js/almacen.js` |
| Texto engañoso | Se quitan caracteres invisibles y de control (incluidos los que invierten el texto) y se normaliza a Unicode NFC. | `js/validacion.js` |
| Detalles internos en errores | Los 5xx muestran un mensaje genérico; las respuestas de la API llevan `Cache-Control: no-store`. | `js/api.js`, `middleware/securityHeaders.js` |
| Terceros comprometidos | Ninguna dependencia externa en el navegador: fuentes, scripts y estilos son propios. | `public/` |

## Cambios en el backend

Solo los necesarios para servir el front end de forma segura:

- `middleware/securityHeaders.js` (nuevo): CSP y cabeceras de seguridad, comentadas una por una.
- `server.js`:
  - `app.disable("x-powered-by")` y `app.use(securityHeaders)`.
  - `express.static("public")` para servir el front end desde el mismo origen que la API.
  - `/api/health` envuelto en `asyncHandler`. Antes, si PostgreSQL estaba apagado, una
    visita a `/api/health` tumbaba el proceso de Node (promesa rechazada sin atrapar).

## Pruebas

En `test-evidence/frontend/` está la evidencia de una corrida real en Chrome contra la API:

- `e2e.mjs`: 74 verificaciones de los flujos completos (plan, lista, recetas, catálogo,
  validaciones, errores del servidor, sin conexión, rutas manipuladas, sin violaciones
  de CSP y sin errores de consola). Resultado: `resultados-e2e.log` y `resultados-e2e.json`.
- `xss.mjs`: guarda nombres maliciosos (`<img onerror>`, `<script>`, `<svg onload>`)
  directo en la API y comprueba que ninguna vista los ejecute. Resultado: `resultados-xss.log`.
- `capturas/`: capturas de cada pantalla en escritorio y en móvil.
- `server-frontend.log`: registro del servidor durante las pruebas.

Para repetirlas (con el servidor corriendo y la base recién cargada con `db/seed.sql`):

```bash
npm install --no-save playwright
npx playwright install chromium
node test-evidence/frontend/e2e.mjs
node test-evidence/frontend/xss.mjs
```

## Limitaciones conocidas del backend

El front end las evita o las explica, pero se corrigen en el servidor:

- No hay inicio de sesión. El front end usa `USUARIO_ACTUAL_ID` de `js/config.js`;
  con login, el servidor debe tomar el `id_usuario` de la sesión (cookie `HttpOnly`,
  `Secure`, `SameSite`) y no del navegador.
- Un texto o número fuera del rango de la base de datos (por ejemplo, una unidad de más
  de 20 caracteres, un entero mayor que `INT` o una fecha como `2026-02-30`) responde
  500 en lugar de 400 (códigos 22001, 22003 y 22008 sin traducir en `errorHandler.js`).
  También un JSON mal formado.
- Al eliminar algo que está en uso, el backend responde 400 con el mensaje
  "el registro relacionado no existe"; el front end lo traduce a "está en uso".
- No hay un endpoint para listar planes; por eso la app recuerda en el navegador los
  planes creados ahí y permite escribir el número de cualquier otro.

## Fuentes tipográficas

Young Serif y Atkinson Hyperlegible Next, auto-hospedadas en `public/fonts/` bajo la
SIL Open Font License 1.1 (licencias incluidas en la misma carpeta).
