'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, UPLOADS, money, getToken } from '../../lib/api';
import {
  ArrowLeft,
  LogOut,
  Plus,
  Edit3,
  Trash2,
  Package,
  ShoppingCart
} from 'lucide-react';

const blank = {
  nombre: '',
  descripcion: '',
  descripcion_detallada: '',
  precio: '',
  precio_pequeno: '',
  precio_mediano: '',
  precio_grande: '',
  categoria_id: ''
};

export default function Admin() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [products, setProducts] = useState([]);
  const [cats, setCats] = useState([]);
  const [orders, setOrders] = useState([]);
  const [tab, setTab] = useState('productos');
  const [error, setError] = useState('');
  const [authError, setAuthError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(blank);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [editId, setEditId] = useState(null);

  async function loadOrders() {
    const data = await api('/carritos/compras/admin');
    setOrders(Array.isArray(data) ? data : []);
  }

  async function loadProducts() {
    const [p, c] = await Promise.all([
      api('/productos'),
      api('/productos/categorias')
    ]);
    setProducts(Array.isArray(p) ? p : []);
    setCats(Array.isArray(c) ? c : []);
  }

  useEffect(() => {
    let active = true;

    async function init() {
      const token = getToken();
      if (!token) {
        setAuthError('No se encontró token en localStorage (de_token está vacío).');
        setLoading(false);
        return;
      }

      try {
        const d = await api('/auth/me');
        if (!active) return;

        // Soporta tanto { usuario: { rol } } como { rol } directamente
        const usuario = d?.usuario || d;

        if (!usuario || !['admin', 'empleado'].includes(usuario.rol)) {
          setAuthError(
            `El servidor respondió, pero el rol recibido es "${usuario?.rol || 'ninguno'}". Respuesta completa: ${JSON.stringify(d)}`
          );
          setLoading(false);
          return;
        }

        setUser(usuario);

        if (usuario.rol === 'admin') {
          try {
            await loadProducts();
          } catch (e) {
            if (active) setError('Error cargando productos: ' + e.message);
          }
        } else {
          setTab('pedidos');
        }

        try {
          await loadOrders();
        } catch (e) {
          if (active) setError((prev) => (prev ? prev + ' | ' : '') + 'Error cargando pedidos: ' + e.message);
        }
      } catch (err) {
        if (!active) return;
        setAuthError(
          `Falló la validación GET /api/auth/me (Estado ${err.status || 'desconocido'}): ${err.message}`
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    init();
    return () => {
      active = false;
    };
  }, []);

  function edit(p) {
    setEditId(p.id);
    setForm({
      nombre: p.nombre,
      descripcion: p.descripcion || '',
      descripcion_detallada: p.descripcion_detallada || '',
      precio: p.precio,
      precio_pequeno: p.precio_pequeno || p.precio,
      precio_mediano: p.precio_mediano || p.precio,
      precio_grande: p.precio_grande || p.precio,
      categoria_id: String(p.categoria_id)
    });
    setPreview(p.imagen ? `${UPLOADS}/uploads/${p.imagen}` : '');
    setFile(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function reset() {
    setEditId(null);
    setForm(blank);
    setFile(null);
    setPreview('');
    setError('');
  }

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (file) fd.append('imagen', file);
      await api(editId ? `/productos/${editId}` : '/productos', {
        method: editId ? 'PUT' : 'POST',
        body: fd
      });
      reset();
      await loadProducts();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(p) {
    if (!confirm(`¿Eliminar el producto "${p.nombre}" del catálogo? Se conservará en el historial de compras.`)) return;
    try {
      await api(`/productos/${p.id}`, { method: 'DELETE' });
      await loadProducts();
    } catch (err) {
      setError(err.message);
    }
  }

  function logout() {
    localStorage.removeItem('de_token');
    localStorage.removeItem('de_user');
    router.push('/login');
  }

  if (loading) {
    return (
      <main className="admin-wrap">
        <div className="panel">Verificando sesión de administrador...</div>
      </main>
    );
  }

  if (authError || !user) {
    return (
      <main className="admin-wrap">
        <div className="panel" style={{ border: '1px solid #e0a8a8', background: '#fff6f6' }}>
          <h2 style={{ marginTop: 0, color: '#8c2d2d' }}>No se pudo abrir el Panel Admin</h2>
          <p style={{ fontWeight: 600 }}>{authError || 'Sesión no válida.'}</p>
          <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
            <Link href="/login" className="btn">Ir a Iniciar Sesión</Link>
            <Link href="/" className="btn secondary">Volver a la tienda</Link>
          </div>
        </div>
      </main>
    );
  }

  const panelName = user.rol === 'empleado' ? 'personal' : 'administración';

  return (
    <>
      <header className="topbar">
        <nav className="nav">
          <Link href="/" className="brand">Dulce <span>Encanto</span>.</Link>
          <span style={{ marginLeft: 'auto', fontWeight: 700 }}>Panel de {panelName}</span>
          <button className="btn secondary small" onClick={logout}>
            <LogOut size={15} /> Salir
          </button>
        </nav>
      </header>

      <main className="admin-wrap">
        <Link href="/" className="muted" style={{ textDecoration: 'none' }}>
          <ArrowLeft size={15} style={{ verticalAlign: 'middle' }} /> Volver a la tienda
        </Link>
        <h1 className="page-title" style={{ marginTop: 16 }}>¡Hola, {user.nombre || 'usuario'}!</h1>
        <p className="muted">
          {user.rol === 'empleado'
            ? 'Consulta los pedidos recibidos.'
            : 'Administra el catálogo y revisa los pedidos de Dulce Encanto.'}
        </p>

        {error && <div className="notice" style={{ marginBottom: 16 }}>{error}</div>}

        <div className="admin-tabs">
          {user.rol === 'admin' && (
            <button className={`btn ${tab === 'productos' ? '' : 'secondary'}`} onClick={() => setTab('productos')}>
              <Package size={16} /> Productos
            </button>
          )}
          <button className={`btn ${tab === 'pedidos' ? '' : 'secondary'}`} onClick={() => setTab('pedidos')}>
            <ShoppingCart size={16} /> Pedidos ({orders.length})
          </button>
        </div>

        {tab === 'productos' && user.rol === 'admin' ? (
          <>
            <section className="panel" style={{ marginBottom: 22 }}>
              <h2 style={{ fontFamily: 'Playfair Display', marginTop: 0 }}>
                {editId ? 'Editar producto' : 'Registrar nuevo producto'}
              </h2>
              <form onSubmit={save}>
                <div className="form-grid">
                  <div className="field">
                    <label>Nombre del producto *</label>
                    <input required value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} />
                  </div>
                  <div className="field">
                    <label>Categoría *</label>
                    <select required value={form.categoria_id} onChange={(e) => setForm({ ...form, categoria_id: e.target.value })}>
                      <option value="">Selecciona categoría</option>
                      {cats.map((c) => (
                        <option key={c.id} value={c.id}>{c.nombre}</option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label>Precio pequeño (S/) *</label>
                    <input
                      type="number" min="0" step="0.01" required
                      value={form.precio_pequeno}
                      onChange={(e) => setForm({ ...form, precio_pequeno: e.target.value, precio: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label>Precio mediano (S/) *</label>
                    <input
                      type="number" min="0" step="0.01" required
                      value={form.precio_mediano}
                      onChange={(e) => setForm({ ...form, precio_mediano: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label>Precio grande (S/) *</label>
                    <input
                      type="number" min="0" step="0.01" required
                      value={form.precio_grande}
                      onChange={(e) => setForm({ ...form, precio_grande: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label>Fotografía (JPG, PNG o WEBP; máximo 5 MB)</label>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        setFile(f || null);
                        if (f) setPreview(URL.createObjectURL(f));
                      }}
                    />
                  </div>
                </div>

                <div className="field">
                  <label>Descripción breve (para el catálogo)</label>
                  <textarea value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} />
                </div>
                <div className="field">
                  <label>Detalles del producto (ingredientes, preparación, porciones, etc.)</label>
                  <textarea
                    value={form.descripcion_detallada}
                    onChange={(e) => setForm({ ...form, descripcion_detallada: e.target.value })}
                    placeholder="Ejemplo: Bizcocho de chocolate, relleno de crema, cobertura de ganache. El tamaño grande rinde aproximadamente 20 porciones."
                  />
                </div>

                {preview && (
                  <div style={{ marginBottom: 14 }}>
                    <img src={preview} alt="Vista previa" style={{ width: 180, height: 140, objectFit: 'cover', borderRadius: 12 }} />
                  </div>
                )}

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button className="btn" disabled={busy}>
                    {busy ? 'Guardando...' : editId ? 'Guardar cambios' : <><Plus size={16} /> Registrar producto</>}
                  </button>
                  {editId && (
                    <button type="button" className="btn secondary" onClick={reset}>Cancelar edición</button>
                  )}
                </div>
              </form>
            </section>

            <section className="panel">
              <h2 style={{ fontFamily: 'Playfair Display', marginTop: 0 }}>Productos registrados ({products.length})</h2>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Foto</th><th>Producto</th><th>Categoría</th><th>Precios (P/M/G)</th><th>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((p) => (
                      <tr key={p.id}>
                        <td>
                          {p.imagen
                            ? <img className="admin-thumb" src={`${UPLOADS}/uploads/${p.imagen}`} alt="" />
                            : '🍰'}
                        </td>
                        <td><b>{p.nombre}</b><br /><small className="muted">{p.descripcion}</small></td>
                        <td>{p.categoria}</td>
                        <td>{money(p.precio_pequeno || p.precio)} / {money(p.precio_mediano || p.precio)} / {money(p.precio_grande || p.precio)}</td>
                        <td>
                          <div style={{ display: 'flex', gap: 7 }}>
                            <button className="btn secondary small" onClick={() => edit(p)}><Edit3 size={14} /> Editar</button>
                            <button className="btn small" style={{ background: '#9b4b4b' }} onClick={() => remove(p)}><Trash2 size={14} /> Eliminar</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        ) : (
          <section className="panel">
            <h2 style={{ fontFamily: 'Playfair Display', marginTop: 0 }}>Pedidos recibidos</h2>
            {orders.length ? (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>N.º</th><th>Fecha</th><th>Cliente</th><th>Contacto</th><th>Descuento</th><th>Total</th><th>Detalle</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((o) => (
                      <tr key={o.id}>
                        <td>#{o.id}</td>
                        <td>{new Date(o.fecha_creacion).toLocaleString('es-PE')}</td>
                        <td>{o.cliente_nombre}</td>
                        <td>{o.cliente_correo}<br />{o.cliente_telefono}</td>
                        <td>{money(o.descuento_aplicado)}</td>
                        <td><b>{money(o.total)}</b></td>
                        <td>{(o.items || []).map((x, i) => <div key={i}>{x.nombre} · {x.tamano} × {x.cantidad}</div>)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="empty">Aún no hay pedidos registrados.</div>
            )}
          </section>
        )}
      </main>

      <footer className="footer">Dulce Encanto · Panel de {panelName}</footer>
    </>
  );
}