require('dotenv').config({ quiet: true });
const app = require('./app');
const pool = require('./config/db');

const PORT = process.env.PORT || 3000;

(async () => {
  try {
    await pool.query('SELECT 1');
    console.log('✅ Conectado a PostgreSQL');
  } catch (error) {
    console.error('❌ No se pudo conectar a PostgreSQL:', error.message);
    process.exit(1);
  }
  app.listen(PORT, () => console.log(`🚀 Servidor en http://localhost:${PORT}`));
})();
