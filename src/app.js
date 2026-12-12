const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const rutas = require('./routes');
const webhook = require('./controllers/webhook.controller');
const { noEncontrado, manejarErrores } = require('./middlewares/errorHandler');

const app = express();

app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN || false }));
if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));

// El webhook necesita el body "crudo" para verificar la firma de Stripe: va ANTES de express.json()
app.post('/api/webhooks/stripe', express.raw({ type: 'application/json' }), webhook.recibir);

app.use(express.json({ limit: '20kb' }));
app.use('/api', rutas);

// Tienda de ejemplo (HTML + JS) para probar el flujo completo de pago
app.use(express.static(path.join(__dirname, '..', 'public')));

app.use(noEncontrado);
app.use(manejarErrores);

module.exports = app;
