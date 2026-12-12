# 💳 Pagos con Stripe · Tienda + API

Tienda online con **pagos reales con tarjeta** usando **Stripe Checkout** y **webhooks**. Incluye una API en Node.js y una página de tienda para probar todo el flujo de compra.

**Tecnologías:** Node.js · Express 5 · PostgreSQL · Stripe (Checkout, Webhooks, Refunds) · HTML/CSS/JS

## ✨ Características

- **Stripe Checkout**: el cliente paga en la página segura de Stripe, así los datos de la tarjeta nunca pasan por el servidor.
- **Webhooks con firma verificada**: el pedido solo se marca como pagado cuando Stripe lo confirma, no cuando el navegador lo dice.
- **Idempotencia**: si Stripe envía el mismo evento dos veces, solo se procesa una.
- **Reserva de stock**: al iniciar el pago se apartan los productos durante 30 minutos. Si el cliente no paga, el webhook `checkout.session.expired` los libera.
- **Todo o nada**: si Stripe falla al crear el pago, se deshace la reserva (transacción con `ROLLBACK`).
- **Precios desde la base de datos**: el navegador solo envía productos y cantidades, nunca precios.
- **Reembolsos** desde la API de admin. Al confirmarse, el stock vuelve al inventario.
- **Sin sobreventa** cuando compran dos personas a la vez, gracias a `SELECT ... FOR UPDATE`.
- **Tienda de ejemplo** en `/`: carrito, checkout y página de confirmación.

## 🔄 Flujo de pago

```
Navegador                    API                          Stripe
   │  POST /api/checkout  →   │ reserva stock + pedido      │
   │                          │ ── crea sesión ──────────→  │
   │  ← url_pago ──────────── │                             │
   │ ─────────── paga con tarjeta ────────────────────────→ │
   │                          │ ← webhook "completed" ───── │
   │                          │ pedido = pagado ✅          │
   │  /exito.html consulta el estado del pedido             │
```

## 🚀 Instalación

```bash
git clone https://github.com/TU_USUARIO/pagos-stripe-api.git
cd pagos-stripe-api
npm install
cp .env.example .env      # en Windows (CMD): copy .env.example .env
```

1. Crea una cuenta gratis en [stripe.com](https://stripe.com). En modo **prueba**, copia tu clave `sk_test_...` en `STRIPE_SECRET_KEY`.
2. Pon tu contraseña de PostgreSQL en `DB_PASSWORD`.
3. Instala el [Stripe CLI](https://docs.stripe.com/stripe-cli) y, en otra terminal, ejecuta:

   ```bash
   stripe login
   stripe listen --forward-to localhost:3000/api/webhooks/stripe
   ```

   Copia el `whsec_...` que aparece en `STRIPE_WEBHOOK_SECRET`.

4. Prepara la base de datos y levanta el servidor:

   ```bash
   npm run db:setup
   npm run dev
   ```

Abre **http://localhost:3000**, agrega productos y paga con la tarjeta de prueba:

| Tarjeta | Fecha | CVC |
|---|---|---|
| `4242 4242 4242 4242` | Cualquier fecha futura | Cualquiera |

## 📚 Endpoints

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/productos` | Productos disponibles |
| POST | `/api/checkout` | Reserva stock y devuelve la URL de pago |
| GET | `/api/pedidos/sesion/:sessionId` | Estado del pedido (lo usa la página de éxito) |
| POST | `/api/webhooks/stripe` | Recibe los eventos de Stripe |
| GET | `/api/admin/pedidos` | 🔑 Lista de pedidos (header `x-admin-key`) |
| POST | `/api/admin/pedidos/:id/reembolso` | 🔑 Reembolsar un pedido pagado |

**Ejemplo de checkout:**

```json
POST /api/checkout
{
  "email": "cliente@example.com",
  "items": [{ "producto_id": 1, "cantidad": 2 }]
}
```

```json
{ "pedido_id": 1, "total": 50, "url_pago": "https://checkout.stripe.com/c/pay/cs_test_..." }
```

## 📡 Eventos de Stripe que se manejan

| Evento | Qué hace |
|---|---|
| `checkout.session.completed` | Marca el pedido como **pagado** |
| `checkout.session.expired` | Marca el pedido como **expirado** y libera el stock |
| `charge.refunded` | Marca el pedido como **reembolsado** y devuelve el stock |

## 🗂️ Estructura

```
├── database/                 # productos, pedidos, pedido_items, webhook_eventos
├── public/                   # tienda: index.html, app.js, exito.html
└── src/
    ├── controllers/
    │   ├── tienda.controller.js    # productos, checkout, pedidos, reembolsos
    │   └── webhook.controller.js   # eventos de Stripe
    ├── services/stripe.js
    ├── middlewares/          # clave de admin, validación y errores
    ├── routes/
    ├── app.js
    └── server.js
```

## 👤 Autor

**Kevin Marca** · Ingeniería en Sistemas Computacionales · Licencia [MIT](LICENSE)
