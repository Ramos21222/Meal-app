# Planificador de recetas y lista de compras

Aplicación web full stack para elegir qué cocinar cada día de la semana. A partir
del plan, genera la lista de compra con los ingredientes ya sumados y agrupados por
categoría.

- **Front end:** HTML, CSS y JavaScript (módulos ES) sin frameworks, en `public/`.
- **Comunicación:** AJAX con `fetch` y JSON.
- **Back end:** API REST con Node.js y Express.
- **Base de datos:** PostgreSQL.

![Lista de compra generada a partir de un plan semanal](docs/capturas/lista-de-compra.png)

## Funciones

| Pantalla | Qué hace |
|---|---|
| **Plan semanal** | Elige una receta para cada día, en un rango de hasta 7 días. Al crear el plan, abre su lista de compra. |
| **Lista de compra** | Junta los ingredientes de todas las recetas del plan, sumados y agrupados por categoría. Cada marca de «comprado» se guarda al instante. |
| **Recetas** | Busca mientras escribes, filtra por categoría y permite ver, crear, editar y eliminar recetas con sus ingredientes. |
| **Ingredientes y categorías** | Mantiene el catálogo de ingredientes y categorías, sin duplicados. |

## Cómo correrlo

Requisitos: Node.js 18 o más reciente y PostgreSQL 14 o más reciente.

```bash
# 1. Instalar dependencias
npm install

# 2. Copiar las variables de entorno (y cambiar la contraseña si quieres)
cp .env.example .env

# 3. Solo la primera vez: crear el usuario y la base de datos en PostgreSQL
psql -U postgres -c "CREATE ROLE recetas_app LOGIN PASSWORD 'recetas_app_pw';"
psql -U postgres -c "CREATE DATABASE recetas_db OWNER recetas_app;"

# 4. Crear las tablas y cargar los datos de prueba
psql -h localhost -U recetas_app -d recetas_db -f db/seed.sql

# 5. Levantar el servidor
npm start
```

Luego abre **http://localhost:3000**. El mismo servidor entrega el front end y la
API, así que no hace falta abrir `index.html` por separado ni usar Live Server.

Para desarrollo con recarga automática: `npm run dev`.

### Variables de entorno

Definidas en `.env` (ver `.env.example`):

| Variable | Descripción | Ejemplo |
|---|---|---|
| `PORT` | Puerto del servidor Express | `3000` |
| `DATABASE_URL` | URL completa de conexión a PostgreSQL (tiene prioridad) | `postgres://recetas_app:recetas_app_pw@localhost:5432/recetas_db` |
| `PGHOST` | Host de PostgreSQL (si no se usa `DATABASE_URL`) | `localhost` |
| `PGPORT` | Puerto de PostgreSQL | `5432` |
| `PGUSER` | Usuario de la base de datos | `recetas_app` |
| `PGPASSWORD` | Contraseña de la base de datos | `recetas_app_pw` |
| `PGDATABASE` | Nombre de la base de datos | `recetas_db` |

El archivo `.env` no se sube al repositorio (está en `.gitignore`).

## Estructura del proyecto

```
public/          front end: index.html, css/, fuentes y js/ (api.js es la capa AJAX)
server.js        arma la app Express: cabeceras de seguridad, API y archivos de public/
routes/          un archivo de rutas por recurso de la API
middleware/      validación, manejo de errores y cabeceras de seguridad (CSP)
db/              conexión (pool.js) y esquema con datos de prueba (seed.sql)
docs/            capturas y presentación del proyecto (PDF)
test-evidence/   evidencia de pruebas de la API (curl) y del front end (Playwright)
FRONTEND.md      documentación detallada del front end
```

## API

Todas las respuestas son JSON. El front end usa estos endpoints desde
[`public/js/api.js`](public/js/api.js).

| Método | Ruta | Qué hace |
|---|---|---|
| GET | `/api/health` | Verifica que el servidor y la base de datos respondan. |
| GET | `/api/categorias` | Lista las categorías de ingredientes. |
| POST | `/api/categorias` | Crea una categoría. |
| DELETE | `/api/categorias/:id` | Elimina una categoría. |
| GET | `/api/ingredientes?categoria=` | Lista ingredientes (filtro opcional por categoría). |
| POST | `/api/ingredientes` | Crea un ingrediente. |
| PUT | `/api/ingredientes/:id` | Actualiza un ingrediente. |
| DELETE | `/api/ingredientes/:id` | Elimina un ingrediente (falla si está en uso). |
| GET | `/api/recetas?q=&categoria=` | Lista recetas (búsqueda y filtro opcionales). |
| GET | `/api/recetas/:id` | Detalle de una receta con sus ingredientes. |
| POST | `/api/recetas` | Crea una receta (con ingredientes, opcional). |
| PUT | `/api/recetas/:id` | Actualiza una receta (y reemplaza sus ingredientes si se envían). |
| DELETE | `/api/recetas/:id` | Elimina una receta. |
| POST | `/api/planes` | Crea un plan semanal con una receta por día. |
| GET | `/api/planes/:id/lista-compra` | Genera o devuelve la lista de compra consolidada por categoría. |
| PATCH | `/api/lista-compra-items/:id` | Marca un ingrediente de la lista como comprado o pendiente. |

### Ejemplos de JSON

<details>
<summary>Crear una receta: <code>POST /api/recetas</code></summary>

Petición:

```json
{
  "nombre": "Sopa de vegetales",
  "descripcion": "Sopa ligera de vegetales",
  "tiempo_preparacion": 30,
  "porciones": 4,
  "calorias_estimadas": 220,
  "id_usuario_creador": 1,
  "ingredientes": [
    { "id_ingrediente": 1, "cantidad": 2, "unidad": "unidad" },
    { "id_ingrediente": 2, "cantidad": 1, "unidad": "unidad" }
  ]
}
```

Respuesta `201 Created`:

```json
{
  "id_receta": 4,
  "nombre": "Sopa de vegetales",
  "descripcion": "Sopa ligera de vegetales",
  "tiempo_preparacion": 30,
  "porciones": 4,
  "calorias_estimadas": 220,
  "id_usuario_creador": 1,
  "creado_en": "2026-10-15T19:39:20.358Z",
  "ingredientes": [
    { "id_ingrediente": 1, "cantidad": 2, "unidad": "unidad" },
    { "id_ingrediente": 2, "cantidad": 1, "unidad": "unidad" }
  ]
}
```

</details>

<details>
<summary>Detalle de una receta: <code>GET /api/recetas/1</code></summary>

Respuesta `200 OK`:

```json
{
  "id_receta": 1,
  "nombre": "Ensalada de pollo",
  "descripcion": "Ensalada fresca con pollo a la plancha",
  "tiempo_preparacion": 20,
  "porciones": 2,
  "calorias_estimadas": 350,
  "id_usuario_creador": 1,
  "creado_en": "2026-10-15T19:36:17.518Z",
  "ingredientes": [
    { "id_ingrediente": 3, "nombre": "Lechuga", "cantidad": "2.00", "unidad": "hojas" },
    { "id_ingrediente": 4, "nombre": "Pechuga de pollo", "cantidad": "1.00", "unidad": "unidad" },
    { "id_ingrediente": 10, "nombre": "Sal", "cantidad": "1.00", "unidad": "pizca" }
  ]
}
```

</details>

<details>
<summary>Crear un plan semanal: <code>POST /api/planes</code></summary>

Petición:

```json
{
  "id_usuario": 1,
  "fecha_inicio": "2026-10-19",
  "fecha_fin": "2026-10-25",
  "dias": [
    { "dia_semana": "jueves", "id_receta": 1 },
    { "dia_semana": "viernes", "id_receta": 2 }
  ]
}
```

Respuesta `201 Created`:

```json
{
  "id_plan": 2,
  "id_usuario": 1,
  "fecha_inicio": "2026-10-19T04:00:00.000Z",
  "fecha_fin": "2026-10-25T04:00:00.000Z",
  "dias": [
    { "id_plan_dia": 4, "id_plan": 2, "id_receta": 1, "dia_semana": "jueves" },
    { "id_plan_dia": 5, "id_plan": 2, "id_receta": 2, "dia_semana": "viernes" }
  ]
}
```

</details>

<details>
<summary>Lista de compra consolidada: <code>GET /api/planes/2/lista-compra</code></summary>

Respuesta `200 OK`:

```json
{
  "id_lista": 2,
  "id_plan": 2,
  "categorias": [
    { "nombre": "Condimentos", "items": [
      { "id_item": 12, "ingrediente": "Sal", "cantidad_total": "1.00", "unidad": "pizca", "comprado": false }
    ]},
    { "nombre": "Proteinas", "items": [
      { "id_item": 13, "ingrediente": "Huevo", "cantidad_total": "2.00", "unidad": "unidad", "comprado": false },
      { "id_item": 10, "ingrediente": "Pechuga de pollo", "cantidad_total": "1.00", "unidad": "unidad", "comprado": false }
    ]}
  ]
}
```

</details>

<details>
<summary>Errores: validación (400) y recurso no encontrado (404)</summary>

`POST /api/recetas` sin `nombre`, con el cuerpo `{ "porciones": 2 }`. Respuesta `400 Bad Request`:

```json
{ "error": "Validación fallida.", "details": { "nombre": "es obligatorio" } }
```

`GET /api/recetas/9999`. Respuesta `404 Not Found`:

```json
{ "error": "Receta no encontrada." }
```

</details>

## Validaciones y seguridad

**En el servidor**

- Cada ruta de escritura (`POST`, `PUT`, `PATCH`) valida tipos, longitudes, campos
  obligatorios y formatos antes de tocar la base de datos. Si algo falla, responde
  `400` con el detalle campo por campo (`middleware/validate.js`).
- Las violaciones de `UNIQUE` (409), llave foránea, `CHECK` y `NOT NULL` (400) se
  traducen a mensajes claros (`middleware/errorHandler.js`).
- Los errores no previstos responden `500` con un mensaje genérico, sin detalles
  internos ni SQL.
- Crear o editar una receta y crear un plan se hacen dentro de una transacción.
- Todas las consultas usan parámetros (`$1`, `$2`), nunca texto concatenado.

**En el navegador** (detalle en [FRONTEND.md](FRONTEND.md))

- Cada formulario se valida antes de enviarse: el error aparece junto al campo con
  instrucciones para corregirlo y, si hay errores al enviar, se muestra un resumen y no
  se llama a la API.
- Los límites salen del esquema de la base de datos (`VARCHAR`, `INT`, `DECIMAL(8,2)`).
- Los datos se insertan siempre como texto (`textContent`), nunca como HTML.
- Una Content Security Policy solo permite recursos del propio servidor, con Trusted
  Types. No hay CDNs ni código de terceros en el navegador.

![Formulario de receta con errores de validación](docs/capturas/validaciones.png)

## Pruebas

- **API:** [`test-evidence/run-tests.sh`](test-evidence/run-tests.sh) hace 12
  peticiones reales con `curl`. La salida está en `curl-evidence.log` y `server.log`.
- **Front end:** [`test-evidence/frontend/`](test-evidence/frontend/) tiene 74
  verificaciones de los flujos completos en Chrome con Playwright y 7 pruebas de XSS,
  con sus resultados y capturas.

```bash
# API (con el servidor corriendo)
./test-evidence/run-tests.sh

# Front end (con el servidor corriendo y la base recién cargada con db/seed.sql)
npm install --no-save playwright
npx playwright install chromium
node test-evidence/frontend/e2e.mjs
node test-evidence/frontend/xss.mjs
```

## Capturas

| Plan semanal | Recetas |
|---|---|
| ![Plan semanal con recetas elegidas para tres días](docs/capturas/plan-semanal.png) | ![Tabla de recetas con búsqueda y filtro](docs/capturas/recetas.png) |

| Ingredientes y categorías | Versión móvil |
|---|---|
| ![Catálogo de categorías e ingredientes](docs/capturas/ingredientes-y-categorias.png) | ![Plan, lista de compra y recetas en un teléfono](docs/capturas/movil.png) |

## Autor

Héctor Ramos

## Licencia

[MIT](LICENSE). Las fuentes de `public/fonts/` usan la SIL Open Font License 1.1
(licencias incluidas en esa carpeta).
