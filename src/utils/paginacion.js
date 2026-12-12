// Lee ?pagina=1&limite=20 con valores seguros
function paginacion(query) {
  const pagina = Math.max(1, parseInt(query.pagina, 10) || 1);
  const limite = Math.min(100, Math.max(1, parseInt(query.limite, 10) || 20));
  return { pagina, limite, offset: (pagina - 1) * limite };
}

// Arma "SET col1 = $1, col2 = $2" solo con los campos permitidos que llegaron
function armarUpdate(datos, columnasPermitidas, inicio = 1) {
  const columnas = Object.keys(datos).filter((c) => columnasPermitidas.includes(c));
  const set = columnas.map((c, i) => `${c} = $${i + inicio}`).join(', ');
  return { set, valores: columnas.map((c) => datos[c]), siguiente: columnas.length + inicio };
}

module.exports = { paginacion, armarUpdate };
