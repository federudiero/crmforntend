import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, RefreshCw } from "lucide-react";
import {
  assignOrderDriver,
  createOrder,
  getOrder,
  getPaymentSettings,
  listDrivers,
  listOrderCatalog,
  listOrders,
  markOrderDelivered,
  markOrderNotDelivered,
  updateOrder,
} from "../../services/orderManagement.js";
import { argentinaDayKey, newRequestId, orderCanChangeDelivery, orderCanEdit } from "../../lib/orders.js";
import OrderCard from "./OrderCard.jsx";
import OrderDetailModal from "./OrderDetailModal.jsx";
import OrderForm from "./OrderForm.jsx";

const itemSignature = (items = []) => JSON.stringify(items.map((item) => ({ productId: item.productId, quantity: Number(item.quantity) })));

export default function OrdersWorkspace({ admin = false, deliveriesOnly = false, title = "Mis pedidos" }) {
  const [date, setDate] = useState(() => argentinaDayKey());
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [paymentSettings, setPaymentSettings] = useState(null);
  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [sellerFilter, setSellerFilter] = useState("all");
  const [driverFilter, setDriverFilter] = useState("all");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const requests = [listOrders(date), listOrderCatalog(), getPaymentSettings()];
      if (admin) requests.push(listDrivers());
      const [orderResult, catalogResult, settingsResult, driverResult] = await Promise.all(requests);
      setOrders(orderResult.orders || []);
      setProducts(catalogResult.products || []);
      setPaymentSettings(settingsResult.settings);
      if (admin) setDrivers(driverResult?.drivers || []);
    } catch (loadError) {
      setError(loadError?.message || "No se pudieron cargar los pedidos.");
    } finally { setLoading(false); }
  }, [admin, date]);

  useEffect(() => { load(); }, [load]);

  const sellers = useMemo(() => {
    const map = new Map();
    for (const order of orders) if (order.seller?.uid || order.seller?.email) map.set(order.seller.uid || order.seller.email, order.seller);
    return [...map.entries()];
  }, [orders]);
  const visibleOrders = useMemo(() => orders.filter((order) => {
    if (deliveriesOnly && order.fulfillmentStatus === "pending_assignment") return false;
    if (sellerFilter !== "all" && order.seller?.uid !== sellerFilter && order.seller?.email !== sellerFilter) return false;
    if (driverFilter === "unassigned" && order.delivery) return false;
    if (driverFilter !== "all" && driverFilter !== "unassigned" && order.delivery?.uid !== driverFilter) return false;
    return true;
  }), [deliveriesOnly, driverFilter, orders, sellerFilter]);

  const openDetail = async (orderId) => {
    setDetailLoading(true); setDetail({ order: orders.find((order) => order.id === orderId), history: [] });
    try { setDetail(await getOrder(orderId)); }
    catch (detailError) { setError(detailError?.message || "No se pudo consultar el detalle."); }
    finally { setDetailLoading(false); }
  };

  const saveOrder = async (payload) => {
    setBusyId(editing?.id || "create"); setError(""); setMessage("");
    try {
      if (editing) {
        const next = { orderId: editing.id, expectedRevision: editing.revision, ...payload };
        if (itemSignature(payload.items) === itemSignature(editing.items)) delete next.items;
        if (payload.paymentMethodId === (editing.paymentMethod?.id || "cash")) delete next.paymentMethodId;
        await updateOrder(next);
        setMessage("Pedido actualizado correctamente.");
      } else {
        await createOrder({ requestId: newRequestId(), ...payload });
        setMessage("Pedido creado correctamente.");
      }
      setEditing(null); setFormOpen(false); await load();
    } catch (saveError) {
      setError(saveError?.code === "REVISION_CONFLICT" ? "El pedido cambió en otra sesión. Se actualizaron los datos; revisalos antes de intentar nuevamente." : saveError?.message || "No se pudo guardar el pedido.");
      if (saveError?.status === 409) await load();
    } finally { setBusyId(""); }
  };

  const runAction = async (order, action) => {
    setBusyId(order.id); setError(""); setMessage("");
    try {
      await action();
      setMessage("Pedido actualizado.");
      await load();
    } catch (actionError) {
      setError(actionError?.code === "REVISION_CONFLICT" ? "Otro usuario modificó el pedido. La lista fue actualizada." : actionError?.message || "No se pudo actualizar el pedido.");
      await load();
    } finally { setBusyId(""); }
  };

  return <div className="space-y-5" data-testid={admin ? "admin-orders" : "seller-orders"}>
    <header className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Gestión de pedidos</p><h2 className="mt-1 text-2xl font-bold">{title}</h2><p className="mt-1 text-sm opacity-65">Todos los cambios se validan en el backend. Los importes y permisos no dependen del navegador.</p></div>{!deliveriesOnly ? <button type="button" className="btn btn-primary" disabled={loading || !paymentSettings} onClick={() => { setEditing(null); setFormOpen(true); }}><Plus className="h-4 w-4" /> Crear pedido</button> : null}</header>
    <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-base-300 bg-base-100 p-4">
      <label className="form-control"><span className="label-text text-xs">Fecha de entrega</span><input className="input input-bordered input-sm" type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>
      {admin ? <><label className="form-control"><span className="label-text text-xs">Vendedor</span><select className="select select-bordered select-sm" value={sellerFilter} onChange={(event) => setSellerFilter(event.target.value)}><option value="all">Todos</option>{sellers.map(([key, seller]) => <option key={key} value={key}>{seller.name || seller.email || key}</option>)}</select></label><label className="form-control"><span className="label-text text-xs">Repartidor</span><select className="select select-bordered select-sm" value={driverFilter} onChange={(event) => setDriverFilter(event.target.value)}><option value="all">Todos</option><option value="unassigned">Sin asignar</option>{drivers.map((driver) => <option key={driver.uid} value={driver.uid}>{driver.name || driver.email}</option>)}</select></label></> : null}
      <button type="button" className="btn btn-sm btn-outline" onClick={load} disabled={loading}><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Actualizar</button>
    </div>
    {error ? <div role="alert" className="alert alert-error"><span>{error}</span></div> : null}{message ? <div role="status" className="alert alert-success"><span>{message}</span></div> : null}
    {loading && !orders.length ? <div className="grid min-h-48 place-items-center"><span className="loading loading-spinner loading-lg" /></div> : visibleOrders.length ? <div className="grid gap-4 xl:grid-cols-2">{visibleOrders.map((order) => <OrderCard key={order.id} order={order} onDetail={openDetail} actions={<>
      {!deliveriesOnly && orderCanEdit(order) ? <button type="button" className="btn btn-sm btn-ghost" onClick={() => { setEditing(order); setFormOpen(true); }}>Editar</button> : null}
      {admin && orderCanEdit(order) ? <select aria-label={`Asignar repartidor a ${order.customer?.name}`} className="select select-bordered select-sm" value={order.delivery?.uid || ""} disabled={busyId === order.id} onChange={(event) => { const driverUid = event.target.value; if (driverUid) runAction(order, () => assignOrderDriver(order.id, driverUid, order.revision)); }}><option value="">Asignar repartidor…</option>{drivers.map((driver) => <option key={driver.uid} value={driver.uid}>{driver.name || driver.email}</option>)}</select> : null}
      {admin && orderCanChangeDelivery(order) ? <><button type="button" className="btn btn-sm btn-success" disabled={busyId === order.id || order.fulfillmentStatus === "delivered"} onClick={() => runAction(order, () => markOrderDelivered(order.id, order.revision))}>Entregado</button><button type="button" className="btn btn-sm btn-error btn-outline" disabled={busyId === order.id || order.fulfillmentStatus === "not_delivered"} onClick={() => runAction(order, () => markOrderNotDelivered(order.id, order.revision))}>No entregado</button></> : null}
    </>} />)}</div> : <div className="rounded-2xl border border-dashed border-base-300 bg-base-100 p-10 text-center"><p className="font-medium">No hay pedidos para esta fecha y filtros.</p></div>}
    {formOpen ? <div className="modal modal-open" role="dialog" aria-modal="true" aria-label={editing ? "Editar pedido" : "Crear pedido"}><div className="modal-box max-w-4xl"><h3 className="mb-4 text-xl font-bold">{editing ? "Editar pedido abierto" : "Nuevo pedido"}</h3><OrderForm products={products} paymentSettings={paymentSettings} initialOrder={editing} defaultDate={date} saving={Boolean(busyId)} onSubmit={saveOrder} onCancel={() => { if (!busyId) { setEditing(null); setFormOpen(false); } }} /></div><button type="button" className="modal-backdrop" onClick={() => { if (!busyId) setFormOpen(false); }}>Cerrar</button></div> : null}
    <OrderDetailModal detail={detail} loading={detailLoading} onClose={() => setDetail(null)} />
  </div>;
}
