const AppError = require('../utils/AppError');

// Valida req.body con un esquema de Zod antes de llegar al controlador
function validar(esquema) {
  return (req, res, next) => {
    const resultado = esquema.safeParse(req.body ?? {});

    if (!resultado.success) {
      const detalles = resultado.error.issues.map((issue) => ({
        campo: issue.path.join('.') || (issue.keys || []).join(', '),
        mensaje: issue.message,
      }));
      return next(new AppError(400, 'Datos inválidos', detalles));
    }

    req.body = resultado.data; // datos ya limpios y con tipos correctos
    next();
  };
}

// Revisa que :id sea un número entero positivo
function validarId(req, res, next) {
  for (const [nombre, valor] of Object.entries(req.params)) {
    if (!/^\d+$/.test(valor) || Number(valor) < 1) {
      return next(new AppError(400, `El parámetro "${nombre}" debe ser un número válido`));
    }
  }
  next();
}

module.exports = { validar, validarId };
