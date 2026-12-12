const { Router } = require('express');
const tienda = require('../controllers/tienda.controller');
const esquemas = require('../validators/esquemas');
const { validar, validarId } = require('../middlewares/validar');
const exigirAdminKey = require('../middlewares/adminKey');

const router = Router();

router.get('/health', (req, res) => res.json({ ok: true, stripe: Boolean(process.env.STRIPE_SECRET_KEY) }));
router.get('/productos', tienda.listarProductos);
router.post('/checkout', validar(esquemas.checkout), tienda.crearCheckout);
router.get('/pedidos/sesion/:sessionId', tienda.pedidoPorSesion);

router.get('/admin/pedidos', exigirAdminKey, tienda.listarPedidos);
router.post('/admin/pedidos/:id/reembolso', exigirAdminKey, validarId, tienda.reembolsar);

module.exports = router;
