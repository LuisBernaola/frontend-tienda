'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, imgUrl, money, getToken } from '../lib/api';
import { ShoppingBag, LogOut, UserRound, Trash2, Plus, Minus, Heart, PackageCheck, MessageCircle, X, Eye } from 'lucide-react';

const fallback = 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=900&q=85';
const sizeNames = ['Pequeño', 'Mediano', 'Grande'];
const whatsappNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '51999999999';
const priceFor = (p, size) => Number(p?.[{ Pequeño: 'precio_pequeno', Mediano: 'precio_mediano', Grande: 'precio_grande' }[size]] || p?.precio || 0);

export default function Home() {
  const [products, setProducts] = useState([]);
  const [cats, setCats] = useState([]);
  const [cat, setCat] = useState('');
  const [q, setQ] = useState('');
  const [cartId, setCartId] = useState('');
  const [cart, setCart] = useState(null);
  const [user, setUser] = useState(null);
  const [form, setForm] = useState({ cliente_nombre: '', cliente_correo: '', cliente_telefono: '' });
  const [receipt, setReceipt] = useState(null);
  const [toast, setToast] = useState('');
  const [busy, setBusy] = useState(false);
  const [orders, setOrders] = useState([]);
  const [selected, setSelected] = useState(null);
  const [size, setSize] = useState('Mediano');
  const [quantity, setQuantity] = useState(1);

  const msg = (t) => {
    setToast(t);
    setTimeout(() => setToast(''), 2800);
  };

  async function loadProducts() {
    try {
      const p = new URLSearchParams();
      if (q) p.set('q', q);
      if (cat) p.set('categoria_id', cat);
      setProducts(await api('/productos?' + p.toString()));
    } catch (e) {
      msg(e.message);
    }
  }

  async function refreshCart(id = cartId) {
    if (!id) return;
    try {
      setCart(await api(`/carritos/${id}`));
    } catch {
      setCart(null);
      localStorage.removeItem('de_cart');
      setCartId('');
    }
  }

  useEffect(() => {
    api('/productos/categorias').then(setCats).catch(() => {});
    const token = getToken();
    if (token) {
      api('/auth/me')
        .then((d) => {
          setUser(d.usuario);
          setForm((f) => ({
            ...f,
            cliente_nombre: d.usuario.nombre,
            cliente_correo: d.usuario.correo,
            cliente_telefono: d.usuario.telefono || ''
          }));
        })
        .catch(() => {
          localStorage.removeItem('de_token');
          localStorage.removeItem('de_user');
        });
    }
    const id = localStorage.getItem('de_cart');
    if (id) {
      setCartId(id);
      refreshCart(id);
    } else {
      api('/carritos', { method: 'POST', body: JSON.stringify({}) })
        .then((d) => {
          localStorage.setItem('de_cart', d.id);
          setCartId(String(d.id));
        })
        .catch(() => {});
    }
  }, []);

  useEffect(() => {
    loadProducts();
  }, [q, cat]);

  useEffect(() => {
    if (user?.rol === 'cliente') {
      api('/carritos/compras/mis-pedidos').then(setOrders).catch(() => {});
    }
  }, [user]);

  async function add(p, chosenSize = 'Mediano', qty = 1) {
    try {
      let id = cartId;
      if (!id) {
        const c = await api('/carritos', { method: 'POST', body: JSON.stringify({}) });
        id = String(c.id);
        setCartId(id);
        localStorage.setItem('de_cart', id);
      }
      await api(`/carritos/${id}/items`, {
        method: 'POST',
        body: JSON.stringify({ producto_id: p.id, cantidad: qty, tamano: chosenSize })
      });
      await refreshCart(id);
      setSelected(null);
      msg('¡Agregado a tu carrito!');
    } catch (e) {
      msg(e.message);
    }
  }

  async function change(item, delta) {
    try {
      const n = item.cantidad + delta;
      if (n < 1) await api(`/carritos/${cartId}/items/${item.item_id}`, { method: 'DELETE' });
      else await api(`/carritos/${cartId}/items/${item.item_id}`, { method: 'PUT', body: JSON.stringify({ cantidad: n }) });
      await refreshCart();
    } catch (e) {
      msg(e.message);
    }
  }

  async function checkout(e) {
    e.preventDefault();
    if (!cart?.items?.length) return msg('Tu carrito está vacío.');
    setBusy(true);
    try {
      const d = await api(`/carritos/${cartId}/confirmar`, { method: 'POST', body: JSON.stringify(form) });
      setReceipt(d);
      setCart(null);
      localStorage.removeItem('de_cart');
      const c = await api('/carritos', { method: 'POST', body: JSON.stringify({}) });
      localStorage.setItem('de_cart', c.id);
      setCartId(String(c.id));
      if (user?.rol === 'cliente') {
        api('/carritos/compras/mis-pedidos').then(setOrders).catch(() => {});
      }
    } catch (e) {
      msg(e.message);
    } finally {
      setBusy(false);
    }
  }

  function logout() {
    localStorage.removeItem('de_token');
    localStorage.removeItem('de_user');
    setUser(null);
    msg('Sesión cerrada.');
  }

  const count = cart?.items?.reduce((s, x) => s + x.cantidad, 0) || 0;

  return (
    <>
      <header className="topbar">
        <nav className="nav">
          <Link href="/" className="brand">Dulce <span>Encanto</span>.</Link>
          <div className="navsearch">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar tortas, postres, bocaditos..." />
          </div>
          <div className="navlinks">
            <a href="#catalogo" className="nav-anchor">Catálogo</a>
            <a href="#nosotros" className="nav-anchor hide-mobile">Nosotros</a>
            <a href="#carrito" className="btn"><ShoppingBag size={16} /> Carrito ({count})</a>
            {user?.rol === 'admin' || user?.rol === 'empleado' ? (
              <Link className="btn secondary" href="/admin">Panel {user.rol === 'admin' ? 'admin' : 'personal'}</Link>
            ) : user ? (
              <span className="hide-mobile">Hola, {user.nombre.split(' ')[0]}</span>
            ) : (
              <Link className="btn secondary" href="/login"><UserRound size={15} /> Ingresar</Link>
            )}
            {user && (
              <button className="btn secondary small" onClick={logout}><LogOut size={15} /></button>
            )}
          </div>
        </nav>
      </header>

      <section className="hero">
        <div className="hero-content">
          <div className="eyebrow">Pastelería artesanal · Hecho con amor</div>
          <h1>Un detalle dulce para cada momento.</h1>
          <p>Tortas, postres y bocaditos preparados especialmente para celebrar tus momentos favoritos.</p>
          <a className="btn gold" href="#catalogo">Descubrir sabores <Heart size={16} /></a>
        </div>
      </section>

      <section className="section" id="catalogo">
        <div className="section-head">
          <div>
            <div className="eyebrow" style={{ color: 'var(--rose)' }}>Nuestro catálogo</div>
            <h2>Pequeños antojos, grandes sonrisas</h2>
            <div className="muted">Elaborados con dedicación e ingredientes seleccionados. Selecciona una torta para ver tamaños y detalles.</div>
          </div>
        </div>
        <div className="filters">
          <button className={`chip ${!cat ? 'active' : ''}`} onClick={() => setCat('')}>Todos</button>
          {cats.map((c) => (
            <button key={c.id} className={`chip ${String(c.id) === cat ? 'active' : ''}`} onClick={() => setCat(String(c.id))}>
              {c.nombre}
            </button>
          ))}
        </div>
        {products.length ? (
          <div className="grid">
            {products.map((p) => (
              <article
                className="product"
                key={p.id}
                onClick={() => {
                  setSelected(p);
                  setSize('Mediano');
                  setQuantity(1);
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setSelected(p);
                    setSize('Mediano');
                    setQuantity(1);
                  }
                }}
              >
                <div className="product-img">
                  <img src={imgUrl(p.imagen, fallback)} alt={p.nombre} />
                  <span className="view-hint"><Eye size={15} /> Ver detalles</span>
                </div>
                <div className="product-body">
                  <span className="category">{p.categoria}</span>
                  <h3>{p.nombre}</h3>
                  <p>{p.descripcion}</p>
                  <div className="product-foot">
                    <span className="price">Desde {money(Math.min(priceFor(p, 'Pequeño'), priceFor(p, 'Mediano'), priceFor(p, 'Grande')))}</span>
                    <button
                      className="btn small"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelected(p);
                        setSize('Mediano');
                        setQuantity(1);
                      }}
                    >
                      <Eye size={15} /> Ver / comprar
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="empty">No encontramos productos. Prueba con otra búsqueda o categoría.</div>
        )}
      </section>

      <section className="section about-section" id="nosotros">
        <div className="eyebrow" style={{ color: 'var(--rose)' }}>Conócenos</div>
        <h2>Un poquito de Dulce Encanto</h2>
        <p className="muted">Somos una pastelería dedicada a preparar tortas, postres y bocaditos para acompañar tus celebraciones y momentos especiales.</p>
        <div className="about-grid">
          <article className="panel">
            <h3>Nuestra misión</h3>
            <p>Crear productos de pastelería frescos y deliciosos, elaborados con dedicación, buenos ingredientes y atención cercana para endulzar cada ocasión.</p>
          </article>
          <article className="panel">
            <h3>Nuestra visión</h3>
            <p>Ser una pastelería reconocida por la calidad, creatividad y confianza, convirtiéndonos en parte de los momentos más especiales de nuestros clientes.</p>
          </article>
          <article className="panel">
            <h3>Nuestro compromiso</h3>
            <p>Cuidar cada detalle de nuestros productos y brindar una experiencia de compra sencilla, cálida y transparente.</p>
          </article>
        </div>
      </section>

      <section className="section" id="carrito">
        <div className="section-head">
          <div>
            <div className="eyebrow" style={{ color: 'var(--rose)' }}>Tu selección</div>
            <h2>Carrito de compras</h2>
            <div className="muted">Revisa tus favoritos antes de confirmar tu pedido.</div>
          </div>
        </div>
        <div className="cart-layout">
          <div className="panel">
            {cart?.items?.length ? (
              cart.items.map((x) => (
                <div className="cart-item" key={x.item_id}>
                  <div className="cart-thumb">
                    {x.imagen ? <img src={imgUrl(x.imagen)} alt="" /> : '🍰'}
                  </div>
                  <div className="cart-item-info">
                    <strong>{x.nombre}</strong>
                    <small className="muted">Tamaño: {x.tamano} · {money(x.precio_unitario)} c/u</small>
                    <div className="qty" style={{ marginTop: 7 }}>
                      <button onClick={() => change(x, -1)}><Minus size={13} /></button>
                      <b>{x.cantidad}</b>
                      <button onClick={() => change(x, 1)}><Plus size={13} /></button>
                      <button onClick={() => change(x, -x.cantidad)} title="Eliminar"><Trash2 size={13} /></button>
                    </div>
                  </div>
                  <b>{money(x.importe)}</b>
                </div>
              ))
            ) : (
              <div className="empty">
                <ShoppingBag size={28} />
                <p>Tu carrito está esperando algo delicioso.</p>
                <a href="#catalogo" className="btn small">Ver productos</a>
              </div>
            )}
          </div>

          <div className="panel">
            <h3 style={{ fontFamily: 'Playfair Display', marginTop: 0 }}>Resumen del pedido</h3>
            <div className="summary-row"><span>Subtotal</span><b>{money(cart?.subtotal)}</b></div>
            {user?.beneficio_activo && (
              <div className="discount">¡Beneficio de cliente! Tienes 10% de descuento aplicado automáticamente.</div>
            )}
            <div className="summary-row"><span>Descuento</span><b>- {money(cart?.descuento)}</b></div>
            <div className="summary-row total"><span>Total</span><span>{money(cart?.total)}</span></div>
            <form onSubmit={checkout}>
              <h3 style={{ fontFamily: 'Playfair Display', fontSize: 19 }}>Datos para la entrega</h3>
              {user ? (
                <p className="muted" style={{ fontSize: 13 }}>Usaremos los datos de tu cuenta: {user.nombre} · {user.correo}</p>
              ) : (
                <>
                  <div className="field">
                    <label>Nombre completo *</label>
                    <input required value={form.cliente_nombre} onChange={(e) => setForm({ ...form, cliente_nombre: e.target.value })} />
                  </div>
                  <div className="field">
                    <label>Correo electrónico *</label>
                    <input type="email" required value={form.cliente_correo} onChange={(e) => setForm({ ...form, cliente_correo: e.target.value })} />
                  </div>
                  <div className="field">
                    <label>Teléfono</label>
                    <input value={form.cliente_telefono} onChange={(e) => setForm({ ...form, cliente_telefono: e.target.value })} />
                  </div>
                </>
              )}
              <button className="btn" style={{ width: '100%', marginTop: 10 }} disabled={busy || !cart?.items?.length}>
                {busy ? 'Procesando...' : <>Confirmar compra <PackageCheck size={17} /></>}
              </button>
              <small className="muted" style={{ display: 'block', marginTop: 10 }}>
                Al confirmar, se registrará tu pedido. Coordinaremos contigo los detalles de entrega.
              </small>
            </form>
          </div>
        </div>
      </section>

      {user?.rol === 'cliente' && orders.length > 0 && (
        <section className="section">
          <h2>Mis pedidos</h2>
          <div className="panel">
            {orders.map((o) => (
              <div className="cart-item" key={o.id}>
                <div className="cart-item-info">
                  <strong>Pedido #{o.id}</strong>
                  <small className="muted">{new Date(o.fecha_creacion).toLocaleString('es-PE')}</small>
                </div>
                <b>{money(o.total)}</b>
              </div>
            ))}
          </div>
        </section>
      )}

      <footer className="footer">
        <div className="brand">Dulce <span>Encanto</span>.</div>
        <p>Endulzamos tus momentos especiales.</p>
        <a href="#nosotros">Quiénes somos</a> · <a href="#catalogo">Catálogo</a>
        <small style={{ display: 'block', marginTop: 12 }}>© {new Date().getFullYear()} Dulce Encanto · Pastelería artesanal</small>
      </footer>

      <a
        className="whatsapp-float"
        href={`https://wa.me/${whatsappNumber}?text=Hola%20Dulce%20Encanto%2C%20quisiera%20hacer%20una%20consulta.`}
        target="_blank"
        rel="noreferrer"
        aria-label="Contactar por WhatsApp"
      >
        <MessageCircle size={27} />
      </a>

      {selected && (
        <div className="product-modal-backdrop" onClick={() => setSelected(null)}>
          <section className="product-modal" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setSelected(null)} aria-label="Cerrar"><X /></button>
            <div className="modal-photo">
              <img src={imgUrl(selected.imagen, fallback)} alt={selected.nombre} />
            </div>
            <div className="modal-info">
              <span className="category">{selected.categoria}</span>
              <h2>{selected.nombre}</h2>
              <p>{selected.descripcion_detallada || selected.descripcion || 'Preparado artesanalmente con ingredientes seleccionados.'}</p>
              <div className="modal-size-label">Elige el tamaño</div>
              <div className="size-options">
                {sizeNames.map((s) => (
                  <button key={s} className={size === s ? 'selected' : ''} onClick={() => setSize(s)}>
                    <b>{s}</b>
                    <span>{money(priceFor(selected, s))}</span>
                  </button>
                ))}
              </div>
              <div className="modal-buy-row">
                <div className="qty modal-qty">
                  <button onClick={() => setQuantity(Math.max(1, quantity - 1))}><Minus size={14} /></button>
                  <b>{quantity}</b>
                  <button onClick={() => setQuantity(quantity + 1)}><Plus size={14} /></button>
                </div>
                <strong className="modal-total">{money(priceFor(selected, size) * quantity)}</strong>
              </div>
              <button className="btn modal-add" onClick={() => add(selected, size, quantity)}>
                <ShoppingBag size={17} /> Agregar al carrito
              </button>
              <small className="muted">Puedes revisar tu pedido y completar la compra en el carrito. No necesitas registrarte.</small>
            </div>
          </section>
        </div>
      )}

      {receipt && (
        <div className="auth-wrap" style={{ position: 'fixed', inset: 0, zIndex: 70, background: '#39262299' }}>
          <div className="auth-card">
            <div style={{ textAlign: 'center', fontSize: 42 }}>🎂</div>
            <h1 style={{ textAlign: 'center' }}>¡Gracias por tu compra!</h1>
            <p className="muted" style={{ textAlign: 'center' }}>Tu pedido ha sido registrado correctamente.</p>
            <div className="notice">
              <b>Comprobante de pedido #{receipt.pedido_id}</b><br />
              Cliente: {receipt.cliente_nombre}<br />
              Total pagado: <b>{money(receipt.total)}</b>
            </div>
            {receipt.items.map((x, i) => (
              <div className="summary-row" key={i}>
                <span>{x.nombre} · {x.tamano} × {x.cantidad}</span>
                <b>{money(x.precio_unitario * x.cantidad)}</b>
              </div>
            ))}
            <button className="btn" style={{ width: '100%' }} onClick={() => setReceipt(null)}>Continuar comprando</button>
          </div>
        </div>
      )}

      {toast && <div className="toast">{toast}</div>}
    </>
  );
}