const { z } = require('zod');

module.exports = {
  checkout: z.object({
    email: z.email('Email no válido').trim().toLowerCase(),
    items: z
      .array(z.object({ producto_id: z.number().int().positive(), cantidad: z.number().int().positive().max(20) }))
      .min(1, 'El carrito está vacío')
      .max(50),
  }),
};
