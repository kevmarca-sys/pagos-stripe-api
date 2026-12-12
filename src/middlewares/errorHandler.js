const AppError = require('../utils/AppError');

function noEncontrado(req, res, next) {
  next(new AppError(404, `Ruta no encontrada: ${req.method} ${req.originalUrl}`));
}

// Manejador central: todas las respuestas de error tienen el mismo formato
// eslint-disable-next-line no-unused-vars
function manejarErrores(err, req, res, next) {
  if (err.code === '23505') {
    return res.status(409).json({ error: 'Ya existe un registro con ese valor', detalle: err.detail });
  }
  if (err.code === '23503') {
    return res.status(409).json({ error: 'El registro está relacionado con otro que no existe o que depende de él', detalle: err.detail });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'El JSON enviado no es válido' });
  }
  if (typeof err.type === 'string' && err.type.startsWith('Stripe')) {
    console.error('Stripe:', err.message);
    return res.status(502).json({ error: 'No se pudo procesar el pago con Stripe', detalle: err.message });
  }
  if (err instanceof AppError) {
    const cuerpo = { error: err.message };
    if (err.detalles) cuerpo.detalles = err.detalles;
    return res.status(err.status).json(cuerpo);
  }
  console.error(err);
  res.status(500).json({ error: 'Error interno del servidor' });
}

module.exports = { noEncontrado, manejarErrores };
