-- Tienda con pagos Stripe - esquema PostgreSQL
CREATE TABLE IF NOT EXISTS productos (
  id          SERIAL PRIMARY KEY,
  nombre      VARCHAR(150)  NOT NULL,
  descripcion VARCHAR(500),
  emoji       VARCHAR(10)   NOT NULL DEFAULT '📦',
  precio      NUMERIC(10,2) NOT NULL CHECK (precio > 0),
  stock       INTEGER       NOT NULL DEFAULT 0 CHECK (stock >= 0),
  activo      BOOLEAN       NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS pedidos (
  id                     SERIAL PRIMARY KEY,
  email                  VARCHAR(150)  NOT NULL,
  total                  NUMERIC(12,2) NOT NULL,
  estado                 VARCHAR(20)   NOT NULL DEFAULT 'pendiente'
                         CHECK (estado IN ('pendiente', 'pagado', 'expirado', 'reembolsado')),
  stripe_session_id      VARCHAR(255)  UNIQUE,
  stripe_payment_intent  VARCHAR(255),
  creado_en              TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  pagado_en              TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS pedido_items (
  id               SERIAL PRIMARY KEY,
  pedido_id        INTEGER       NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
  producto_id      INTEGER       NOT NULL REFERENCES productos(id),
  cantidad         INTEGER       NOT NULL CHECK (cantidad > 0),
  precio_unitario  NUMERIC(10,2) NOT NULL
);

-- Eventos de Stripe ya procesados (Stripe puede enviar el mismo evento más de una vez)
CREATE TABLE IF NOT EXISTS webhook_eventos (
  id            VARCHAR(255) PRIMARY KEY,
  tipo          VARCHAR(100) NOT NULL,
  recibido_en   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_items_pedido ON pedido_items (pedido_id);
