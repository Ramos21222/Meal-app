require("dotenv").config();
const path = require("path");
const express = require("express");
const pool = require("./db/pool");
const asyncHandler = require("./middleware/asyncHandler");
const { errorHandler, notFound } = require("./middleware/errorHandler");
const { securityHeaders } = require("./middleware/securityHeaders");

const categoriasRouter = require("./routes/categorias");
const ingredientesRouter = require("./routes/ingredientes");
const recetasRouter = require("./routes/recetas");
const planesRouter = require("./routes/planes");
const listaCompraItemsRouter = require("./routes/listaCompraItems");

const app = express();
// No anunciar en cada respuesta que el servidor es Express.
app.disable("x-powered-by");
// Cabeceras de seguridad (CSP, nosniff, anti-clickjacking...) para todo.
app.use(securityHeaders);
app.use(express.json());

// Log sencillo de cada petición (método, ruta, status, duración) a consola.
// Sirve como evidencia de ejecución y para depuración.
app.use((req, res, next) => {
  const start = Date.now();
  res.on("finish", () => {
    const ms = Date.now() - start;
    console.log(`${new Date().toISOString()} ${req.method} ${req.originalUrl} -> ${res.statusCode} (${ms}ms)`);
  });
  next();
});

// Envuelto en asyncHandler: sin él, si PostgreSQL está apagado la promesa
// rechazada no se atrapa y el proceso de Node se cae.
app.get(
  "/api/health",
  asyncHandler(async (req, res) => {
    await pool.query("SELECT 1");
    res.json({ status: "ok", hora: new Date().toISOString() });
  })
);

app.use("/api/categorias", categoriasRouter);
app.use("/api/ingredientes", ingredientesRouter);
app.use("/api/recetas", recetasRouter);
app.use("/api/planes", planesRouter);
app.use("/api/lista-compra-items", listaCompraItemsRouter);

// Front end (HTML, CSS y JS de /public) servido desde el MISMO origen que la API:
// el navegador no necesita CORS y la CSP puede limitar todo a 'self'.
app.use(
  express.static(path.join(__dirname, "public"), {
    index: "index.html",
    dotfiles: "ignore",
    redirect: false,
  })
);

// 404 para cualquier ruta no definida arriba
app.use(notFound);
// Manejo de errores central (siempre al final)
app.use(errorHandler);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`API escuchando en http://localhost:${PORT}`);
});
