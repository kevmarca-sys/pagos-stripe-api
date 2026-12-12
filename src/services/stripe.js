const Stripe = require('stripe');
const AppError = require('../utils/AppError');

let stripe = null;

// Cliente de Stripe (se crea una sola vez)
function obtenerStripe() {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new AppError(503, 'Stripe no está configurado. Agrega STRIPE_SECRET_KEY (sk_test_...) en el .env');
  }
  if (!stripe) stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  return stripe;
}

module.exports = { obtenerStripe };
