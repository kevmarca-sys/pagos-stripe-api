const pool = require('../config/db');
const AppError = require('../utils/AppError');
const { obtenerStripe } = require('../services/stripe');

async function devolverStock(cliente, pedidoId) {
  await cliente.query(
    `UPDATE productos p SET stock = p.stock + i.cantidad
     FROM pedido_items i WHERE i.pedido_id = $1 AND p.id = i.producto_id`,
    [pedidoId],
  );
}

// Qué hacer con cada tipo de evento
const manejadores = {
  // El cliente pagó
  'checkout.session.completed': async (cliente, sesion) => {
    if (sesion.payment_status !== 'paid') return;
    await cliente.query(
      `UPDATE pedidos SET estado = 'pagado', pagado_en = NOW(), stripe_payment_intent = $1
       WHERE stripe_session_id = $2 AND estado = 'pendiente'`,
      [sesion.payment_intent, sesion.id],
    );
  },

  // Pasaron 30 minutos sin pagar: se libera el stock reservado
  'checkout.session.expired': async (cliente, sesion) => {
    const { rows } = await cliente.query(
      `UPDATE pedidos SET estado = 'expirado'
       WHERE stripe_session_id = $1 AND estado = 'pendiente' RETURNING id`,
      [sesion.id],
    );
    if (rows[0]) await devolverStock(cliente, rows[0].id);
  },

  // Se hizo un reembolso completo: el producto vuelve al inventario
  'charge.refunded': async (cliente, cargo) => {
    if (!cargo.refunded) return; // reembolso parcial: no cambia el estado
    const { rows } = await cliente.query(
      `UPDATE pedidos SET estado = 'reembolsado'
       WHERE stripe_payment_intent = $1 AND estado = 'pagado' RETURNING id`,
      [cargo.payment_intent],
    );
    if (rows[0]) await devolverStock(cliente, rows[0].id);
  },
};

// POST /api/webhooks/stripe
async function recibir(req, res) {
  if (!process.env.STRIPE_WEBHOOK_SECRET) throw new AppError(503, 'Falta STRIPE_WEBHOOK_SECRET en el .env');

  // 1. Verificar que el evento viene de Stripe (firma con el body crudo)
  let evento;
  try {
    evento = obtenerStripe().webhooks.constructEvent(req.body, req.headers['stripe-signature'], process.env.STRIPE_WEBHOOK_SECRET);
  } catch {
    throw new AppError(400, 'Firma de webhook inválida');
  }

  const manejar = manejadores[evento.type];
  if (!manejar) return res.json({ recibido: true, ignorado: true });

  const cliente = await pool.connect();
  try {
    await cliente.query('BEGIN');
    // 2. Idempotencia: si el evento ya se procesó, no se repite
    const { rowCount } = await cliente.query(
      'INSERT INTO webhook_eventos (id, tipo) VALUES ($1, $2) ON CONFLICT (id) DO NOTHING',
      [evento.id, evento.type],
    );
    if (rowCount) await manejar(cliente, evento.data.object);
    await cliente.query('COMMIT');
    res.json({ recibido: true, duplicado: rowCount === 0 });
  } catch (error) {
    await cliente.query('ROLLBACK');
    throw error; // Stripe reintentará más tarde
  } finally {
    cliente.release();
  }
}

module.exports = { recibir };
