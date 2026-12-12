const carrito = new Map(); // producto_id -> { producto, cantidad }
let productos = [];

const $ = (id) => document.getElementById(id);
const dinero = (n) => `$${Number(n).toFixed(2)}`;

function crear(tag, clase, texto) {
  const el = document.createElement(tag);
  if (clase) el.className = clase;
  if (texto !== undefined) el.textContent = texto; // textContent evita inyección de HTML
  return el;
}

async function cargarProductos() {
  const res = await fetch('/api/productos');
  productos = await res.json();
  const contenedor = $('productos');
  contenedor.replaceChildren();

  for (const p of productos) {
    const card = crear('div', 'card');
    const boton = crear('button', '', p.stock > 0 ? 'Agregar' : 'Agotado');
    boton.disabled = p.stock === 0;
    boton.addEventListener('click', () => agregar(p));
    card.append(
      crear('span', 'emoji', p.emoji),
      crear('h3', '', p.nombre),
      crear('p', '', p.descripcion || ''),
      crear('span', 'precio', dinero(p.precio)),
      crear('span', 'stock', `${p.stock} disponibles`),
      boton,
    );
    contenedor.append(card);
  }
}

function agregar(producto) {
  const actual = carrito.get(producto.id)?.cantidad || 0;
  if (actual >= producto.stock) return mostrarMensaje('No hay más unidades disponibles', true);
  carrito.set(producto.id, { producto, cantidad: actual + 1 });
  pintarCarrito();
}

function quitar(id) {
  const item = carrito.get(id);
  if (!item) return;
  if (item.cantidad > 1) item.cantidad -= 1;
  else carrito.delete(id);
  pintarCarrito();
}

function pintarCarrito() {
  const cont = $('carrito');
  cont.replaceChildren();
  let total = 0;

  for (const [id, { producto, cantidad }] of carrito) {
    total += producto.precio * cantidad;
    const linea = crear('div', 'linea');
    const quitarBtn = crear('button', 'secundario', '−');
    quitarBtn.addEventListener('click', () => quitar(id));
    linea.append(crear('span', '', `${producto.emoji} ${producto.nombre} × ${cantidad}`), quitarBtn);
    cont.append(linea);
  }
  if (!carrito.size) cont.append(crear('p', 'stock', 'Todavía no agregas productos.'));

  $('total').textContent = dinero(total);
  $('pagar').disabled = carrito.size === 0;
}

function mostrarMensaje(texto, esError = false) {
  const m = $('mensaje');
  m.textContent = texto;
  m.className = `mensaje ${esError ? 'error' : ''}`;
}

async function pagar() {
  const email = $('email').value.trim();
  if (!email) return mostrarMensaje('Escribe tu email', true);

  $('pagar').disabled = true;
  mostrarMensaje('Creando tu pago seguro…');

  try {
    const res = await fetch('/api/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        items: [...carrito.values()].map(({ producto, cantidad }) => ({ producto_id: producto.id, cantidad })),
      }),
    });
    const datos = await res.json();
    if (!res.ok) {
      const detalle = datos.detalles?.map((d) => d.mensaje || `${d.producto}: quedan ${d.disponible}`).join(' · ');
      throw new Error(detalle ? `${datos.error}: ${detalle}` : datos.error);
    }
    window.location.href = datos.url_pago; // a la página de pago de Stripe
  } catch (error) {
    mostrarMensaje(error.message, true);
    $('pagar').disabled = false;
    cargarProductos();
  }
}

$('pagar').addEventListener('click', pagar);
if (new URLSearchParams(location.search).has('cancelado')) $('aviso').hidden = false;
cargarProductos();
