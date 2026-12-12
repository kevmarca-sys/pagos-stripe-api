// Prepara la base de datos con un solo comando:  npm run db:setup
//   1. Crea la base de datos si no existe
//   2. Crea las tablas (database/schema.sql)
//   3. Carga datos de ejemplo (database/seed.sql)
require('dotenv').config({ quiet: true });
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

const conexion = {
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 5432,
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD,
};
const nombreBD = process.env.DB_NAME;
const leer = (archivo) => fs.readFileSync(path.join(__dirname, '..', 'database', archivo), 'utf8');

(async () => {
  try {
    if (!nombreBD || !/^[a-z_][a-z0-9_]*$/i.test(nombreBD)) throw new Error('DB_NAME no es válido en el .env');

    const admin = new Client({ ...conexion, database: 'postgres' });
    await admin.connect();
    const { rowCount } = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [nombreBD]);
    if (!rowCount) await admin.query(`CREATE DATABASE ${nombreBD}`);
    console.log(rowCount ? `ℹ️  La base "${nombreBD}" ya existía` : `✅ Base "${nombreBD}" creada`);
    await admin.end();

    const db = new Client({ ...conexion, database: nombreBD });
    await db.connect();
    await db.query(leer('schema.sql'));
    console.log('✅ Tablas listas');
    if (fs.existsSync(path.join(__dirname, '..', 'database', 'seed.sql'))) {
      await db.query(leer('seed.sql'));
      console.log('✅ Datos de ejemplo cargados');
    }
    // Paso extra opcional de cada proyecto (por ejemplo, crear el admin)
    const extra = path.join(__dirname, 'setup-extra.js');
    if (fs.existsSync(extra)) await require(extra)(db);
    await db.end();
    console.log('🎉 Listo. Ahora ejecuta: npm run dev');
  } catch (error) {
    console.error('❌ Error:', error.message);
    if (error.code === '28P01') console.error('   La contraseña DB_PASSWORD del .env no es correcta.');
    process.exit(1);
  }
})();
