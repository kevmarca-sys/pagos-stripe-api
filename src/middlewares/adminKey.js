const crypto = require('crypto');
const AppError = require('../utils/AppError');

// Rutas de administración: exigen el header "x-admin-key"
function exigirAdminKey(req, res, next) {
  const esperado = process.env.ADMIN_API_KEY || '';
  const recibido = req.headers['x-admin-key'] || '';
  const valido = esperado.length > 0 && recibido.length === esperado.length
    && crypto.timingSafeEqual(Buffer.from(recibido), Buffer.from(esperado));
  if (!valido) return next(new AppError(401, 'Clave de administrador inválida'));
  next();
}

module.exports = exigirAdminKey;
