const pool = require('../config/db');
const AppError = require('../utils/AppError');
const { obtenerStripe } = require('../services/stripe');

const MONEDA = 'usd';
const aCentavos = (valor) => Math.round(Number(valor) * 100);
const urlBase = () => process.env.APP_URL || `http://localhost:${process.env.PORT || 3000}`;

// GET /api/productos
async function listarProductos(req, res) {
  const { rows } = await pool.query('SELECT * FROM productos WHERE activo ORDER BY id');
  res.json(rows);
}

// POST /api/checkout
// 1. Reserva el stock  2. Crea el pedido  3. Crea la sesión de pago en Stripe
// Todo en una transacción: si Stripe falla, no queda nada reservado.
async function crearCheckout(req, res) {
  const { email } = req.body;

  // Unir productos repetidos y ordenarlos por id (bloqueo en orden = sin deadlocks)
  const mapa = new Map();
  for (const { producto_id, cantidad } of req.body.items) mapa.set(producto_id, (mapa.get(producto_id) || 0) + cantidad);
  const items = [...mapa.entries()].sort((a, b) => a[0] - b[0]).map(([producto_id, cantidad]) => ({ producto_id, cantidad }));

  const cliente = await pool.connect();
  try {
    await cliente.query('BEGIN');

    const { rows: productos } = await cliente.query(
      'SELECT * FROM productos WHERE id = ANY($1::int[]) AND activo ORDER BY id FOR UPDATE',
      [items.map((i) => i.producto_id)],
    );
    const porId = new Map(productos.map((p) => [p.id, p]));

    const faltantes = [];
    for (const item of items) {
      const p = porId.get(item.producto_id);
      if (!p) throw new AppError(404, `Producto ${item.producto_id} no disponible`);
      if (p.stock < item.cantidad) faltantes.push({ producto: p.nombre, pedido: item.cantidad, disponible: p.stock });
    }
    if (faltantes.length) throw new AppError(409, 'Stock insuficiente', faltantes);

    const totalCentavos = items.reduce((s, i) => s + aCentavos(porId.get(i.producto_id).precio) * i.cantidad, 0);

    const { rows } = await cliente.query(
      'INSERT INTO pedidos (email, total) VALUES ($1, $2) RETURNING id',
      [email, totalCentavos / 100],
    );
    const pedidoId = rows[0].id;

    for (const { producto_id, cantidad } of items) {
      await cliente.query(
        'INSERT INTO pedido_items (pedido_id, producto_id, cantidad, precio_unitario) VALUES ($1, $2, $3, $4)',
        [pedidoId, producto_id, cantidad, porId.get(producto_id).precio],
      );
      await cliente.query('UPDATE productos SET stock = stock - $1 WHERE id = $2', [cantidad, producto_id]);
    }

    // Los precios salen de la base de datos, nunca del navegador
    const sesion = await obtenerStripe().checkout.sessions.create({
      mode: 'payment',
      customer_email: email,
      line_items: items.map(({ producto_id, cantidad }) => {
        const p = porId.get(producto_id);
        return {
          quantity: cantidad,
          price_data: {
            currency: MONEDA,
            unit_amount: aCentavos(p.precio),
            product_data: { name: p.nombre, description: p.descripcion || undefined },
          },
        };
      }),
      metadata: { pedido_id: String(pedidoId) },
      expires_at: Math.floor(Date.now() / 1000) + 30 * 60, // el stock queda reservado 30 minutos
      success_url: `${urlBase()}/exito.html?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${urlBase()}/?cancelado=1`,
    });

    await cliente.query('UPDATE pedidos SET stripe_session_id = $1 WHERE id = $2', [sesion.id, pedidoId]);
    await cliente.query('COMMIT');

    res.status(201).json({ pedido_id: pedidoId, total: totalCentavos / 100, url_pago: sesion.url });
  } catch (error) {
    await cliente.query('ROLLBACK');
    throw error;
  } finally {
    cliente.release();
  }
}

async function detallePedido(where, valor) {
  const { rows } = await pool.query(`SELECT * FROM pedidos WHERE ${where} = $1`, [valor]);
  if (!rows[0]) throw new AppError(404, 'Pedido no encontrado');
  const items = await pool.query(
    `SELECT i.cantidad, i.precio_unitario, p.nombre, p.emoji
     FROM pedido_items i JOIN productos p ON p.id = i.producto_id WHERE i.pedido_id = $1`,
    [rows[0].id],
  );
  const { stripe_payment_intent, ...pedido } = rows[0]; // dato interno, no se expone
  return { ...pedido, items: items.rows };
}

// GET /api/pedidos/sesion/:sessionId  (la página de éxito consulta el estado aquí)
async function pedidoPorSesion(req, res) {
  if (!/^cs_[A-Za-z0-9_]+$/.test(req.params.sessionId)) throw new AppError(400, 'Sesión no válida');
  res.json(await detallePedido('stripe_session_id', req.params.sessionId));
}

// GET /api/admin/pedidos  (requiere x-admin-key)
async function listarPedidos(req, res) {
  const { rows } = await pool.query(
    `SELECT id, email, total, estado, creado_en, pagado_en FROM pedidos ORDER BY creado_en DESC LIMIT 100`,
  );
  res.json(rows);
}

// POST /api/admin/pedidos/:id/reembolso  (requiere x-admin-key)
async function reembolsar(req, res) {
  const { rows } = await pool.query('SELECT * FROM pedidos WHERE id = $1', [req.params.id]);
  const pedido = rows[0];
  if (!pedido) throw new AppError(404, 'Pedido no encontrado');
  if (pedido.estado !== 'pagado' || !pedido.stripe_payment_intent) {
    throw new AppError(409, `Solo se reembolsan pedidos pagados (estado actual: ${pedido.estado})`);
  }

  // Stripe confirmará con el webhook "charge.refunded"
  const reembolso = await obtenerStripe().refunds.create({ payment_intent: pedido.stripe_payment_intent });
  res.status(202).json({ mensaje: 'Reembolso solicitado', reembolso_id: reembolso.id, estado: reembolso.status });
}

module.exports = { listarProductos, crearCheckout, pedidoPorSesion, listarPedidos, reembolsar };
