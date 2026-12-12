// Stripe redirige aquí con ?session_id=...
// El pedido se marca como pagado cuando llega el webhook, así que consultamos unas veces.
const sesion = new URLSearchParams(location.search).get('session_id');
const $ = (id) => document.getElementById(id);

async function consultar(intento = 1) {
  if (!sesion) {
    $('titulo').textContent = 'No encontramos tu pago';
    $('detalle').textContent = '';
    return;
  }
  const res = await fetch(`/api/pedidos/sesion/${encodeURIComponent(sesion)}`);
  const pedido = await res.json();

  if (res.ok && pedido.estado === 'pagado') {
    $('titulo').textContent = `✅ ¡Pago confirmado! Pedido #${pedido.id}`;
    $('detalle').textContent = `Total: $${Number(pedido.total).toFixed(2)} · Enviamos el recibo a ${pedido.email}`;
    $('items').replaceChildren(...pedido.items.map((i) => {
      const li = document.createElement('li');
      li.textContent = `${i.emoji} ${i.nombre} × ${i.cantidad}`;
      return li;
    }));
  } else if (intento < 10) {
    setTimeout(() => consultar(intento + 1), 1500);
  } else {
    $('titulo').textContent = 'Tu pago está en proceso';
    $('detalle').textContent = '¿Está corriendo "stripe listen"? Sin él, el webhook no llega en local.';
  }
}

consultar();
