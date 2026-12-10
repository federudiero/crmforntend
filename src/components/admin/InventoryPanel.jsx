import { useCallback, useEffect, useMemo, useState } from 'react';
import { inventoryRequest } from '../../services/inventory.js';
const empty = { name: '', sku: '', category: '', unit: 'unidad', stock: 0, minimumStock: 0, price: 0, active: true };
const number = (value) => Number(value || 0).toLocaleString('es-AR');
// El hook comparte el estado del inventario con el panel administrativo contenedor.
// eslint-disable-next-line react-refresh/only-export-components
export function useInventory() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const refresh = useCallback(async () => { setLoading(true); setError(''); try { setProducts((await inventoryRequest('list')).products || []); } catch (e) { setError(e.message); } finally { setLoading(false); } }, []);
  useEffect(() => { refresh(); }, [refresh]);
  return { products, loading, error, refresh };
}
export default function InventoryPanel({ inventory }) {
  const { products, loading, error, refresh } = inventory;
  const [draft, setDraft] = useState(empty);
  const [editingId, setEditingId] = useState('');
  const [adjustId, setAdjustId] = useState('');
  const [newStock, setNewStock] = useState('');
  const [reason, setReason] = useState('');
  const [history, setHistory] = useState(null);
  const [query, setQuery] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const visible = useMemo(() => products.filter(p => `${p.name} ${p.sku} ${p.category}`.toLowerCase().includes(query.toLowerCase())), [products, query]);
  const update = (key, value) => setDraft(p => ({ ...p, [key]: value }));
  async function save(event) {
    event.preventDefault(); setSaving(true); setMessage('');
    try { await inventoryRequest(editingId ? 'update' : 'create', { id: editingId, product: draft }); setEditingId(''); setDraft(empty); setMessage('Producto guardado correctamente'); await refresh(); }
    catch (e) { setMessage(e.message); } finally { setSaving(false); }
  }
  async function adjust(event) {
    event.preventDefault(); setSaving(true); setMessage('');
    try { await inventoryRequest('adjust', { id: adjustId, stock: Number(newStock), reason }); setAdjustId(''); setNewStock(''); setReason(''); setMessage('Stock actualizado y movimiento registrado'); await refresh(); }
    catch (e) { setMessage(e.message); } finally { setSaving(false); }
  }
  async function showHistory(id) { try { const data = await inventoryRequest('history', { id }); setHistory({ id, movements: data.movements }); } catch (e) { setMessage(e.message); } }
  return <div className="space-y-6">
    <header><h2 className="text-2xl font-bold">Productos y stock manual</h2><p className="text-sm opacity-70">El inventario solo se modifica mediante ajustes administrativos. No hay carga de ventas ni descuentos automáticos.</p></header>
    {error && <div className="alert alert-error">{error}</div>}{message && <div role="status" className="alert alert-info">{message}</div>}
    <form onSubmit={save} className="p-5 space-y-4 border rounded-2xl bg-base-100 border-base-300"><h3 className="font-semibold">{editingId ? 'Editar producto' : 'Agregar producto'}</h3>
      <div className="grid gap-3 md:grid-cols-3">{[['name','Nombre', 'text'],['sku','Código / SKU','text'],['category','Categoría','text'],['unit','Unidad de medida','text'],['price','Precio de referencia','number'],['minimumStock','Stock mínimo','number'],...(!editingId ? [['stock','Stock inicial','number']] : [])].map(([key,label,type]) => <label key={key} className="form-control"><span className="text-xs font-medium">{label}</span><input className="w-full input input-bordered" type={type} min={type==='number'?0:undefined} step={key==='price'?'0.01':type==='number'?'1':undefined} required={key==='name'} value={draft[key]} onChange={e => update(key,e.target.value)}/></label>)}
        {editingId && <label className="flex items-center gap-2"><input type="checkbox" className="checkbox" checked={draft.active} onChange={e=>update('active',e.target.checked)}/> Producto activo</label>}</div>
      <div className="flex gap-2"><button className="btn btn-primary" type="submit" disabled={saving}>{saving?'Guardando…':'Guardar producto'}</button>{editingId && <button className="btn btn-ghost" type="button" onClick={()=>{setEditingId('');setDraft(empty);}}>Cancelar edición</button>}</div>
    </form>
    {adjustId && <form onSubmit={adjust} className="p-5 space-y-3 border rounded-2xl border-warning bg-base-100"><h3 className="font-semibold">Ajuste manual de stock</h3><input className="w-full input input-bordered" type="number" min="0" step="1" required value={newStock} onChange={e=>setNewStock(e.target.value)} placeholder="Cantidad final"/><input className="w-full input input-bordered" required maxLength="300" value={reason} onChange={e=>setReason(e.target.value)} placeholder="Motivo obligatorio del ajuste"/><button className="btn btn-primary" disabled={saving}>Confirmar ajuste</button><button type="button" className="btn btn-ghost" onClick={()=>setAdjustId('')}>Cancelar</button></form>}
    <section className="p-5 border rounded-2xl bg-base-100 border-base-300"><div className="flex flex-wrap items-center justify-between gap-3 mb-4"><h3 className="font-semibold">Catálogo ({products.length})</h3><div className="flex gap-2"><input className="input input-bordered input-sm" placeholder="Buscar producto" value={query} onChange={e=>setQuery(e.target.value)}/><button className="btn btn-outline btn-sm" onClick={refresh}>Actualizar</button></div></div>
      {loading ? <p>Cargando productos…</p> : <div className="overflow-x-auto"><table className="table table-zebra"><thead><tr><th>Producto</th><th>Categoría</th><th>Precio de referencia</th><th>Stock</th><th>Mínimo</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>{visible.map(p=><tr key={p.id}><td><strong>{p.name}</strong><div className="text-xs opacity-60">{p.sku || 'Sin SKU'}</div></td><td>{p.category || '—'}</td><td>${number(p.price)}</td><td className="font-bold">{number(p.stock)} {p.unit}</td><td>{number(p.minimumStock)}</td><td><span className={`badge ${!p.active?'badge-ghost':p.stock<=p.minimumStock?'badge-warning':'badge-success'}`}>{!p.active?'Inactivo':p.stock<=p.minimumStock?'Stock bajo':'Disponible'}</span></td><td><div className="flex flex-wrap gap-1"><button className="btn btn-xs btn-outline" onClick={()=>{setEditingId(p.id);setDraft({...p});}}>Editar</button><button className="btn btn-xs btn-primary" onClick={()=>{setAdjustId(p.id);setNewStock(String(p.stock));setReason('');}}>Ajustar</button><button className="btn btn-xs btn-ghost" onClick={()=>showHistory(p.id)}>Historial</button></div></td></tr>)}</tbody></table>{!visible.length && <p className="py-4 opacity-60">No hay productos para mostrar.</p>}</div>}
    </section>{history && <section className="p-5 border rounded-2xl bg-base-100 border-base-300"><div className="flex justify-between"><h3 className="font-semibold">Últimos 50 movimientos</h3><button onClick={()=>setHistory(null)} className="btn btn-xs">Cerrar</button></div><div className="overflow-x-auto"><table className="table table-sm"><thead><tr><th>Fecha</th><th>Anterior</th><th>Nuevo</th><th>Diferencia</th><th>Motivo</th><th>Responsable</th></tr></thead><tbody>{history.movements.map(m=><tr key={m.id}><td>{m.createdAt?new Date(m.createdAt).toLocaleString('es-AR'):'—'}</td><td>{m.before}</td><td>{m.after}</td><td>{m.difference}</td><td>{m.reason}</td><td>{m.actorEmail}</td></tr>)}</tbody></table></div></section>}
  </div>;
}
