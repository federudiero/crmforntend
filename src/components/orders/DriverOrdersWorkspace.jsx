import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Truck } from "lucide-react";
import { getOrder, listOrders, markOrderDelivered, markOrderNotDelivered } from "../../services/orderManagement.js";
import { argentinaDayKey, orderIsLocked } from "../../lib/orders.js";
import OrderCard from "./OrderCard.jsx";
import OrderDetailModal from "./OrderDetailModal.jsx";

export default function DriverOrdersWorkspace() {
  const [date, setDate] = useState(() => argentinaDayKey());
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { setOrders((await listOrders(date)).orders || []); }
    catch (loadError) { setError(loadError?.message || "No se pudieron cargar tus repartos."); }
    finally { setLoading(false); }
  }, [date]);
  useEffect(() => { load(); }, [load]);

  const openDetail = async (orderId) => {
    setDetailLoading(true); setDetail({ order: orders.find((order) => order.id === orderId), history: [] });
    try { setDetail(await getOrder(orderId)); }
    catch (detailError) { setError(detailError?.message || "No se pudo cargar el detalle."); }
    finally { setDetailLoading(false); }
  };

  const mark = async (order, delivered) => {
    setBusyId(order.id); setError(""); setMessage("");
    try {
      if (delivered) await markOrderDelivered(order.id, order.revision);
      else await markOrderNotDelivered(order.id, order.revision);
      setMessage(delivered ? "Entrega confirmada." : "Pedido marcado como no entregado.");
    } catch (actionError) {
      setError(actionError?.code === "REVISION_CONFLICT" ? "El pedido fue modificado por otra persona. Actualizamos la lista para que revises su estado." : actionError?.message || "No se pudo registrar el resultado.");
    } finally {
      await load();
      setBusyId("");
    }
  };

  return <div className="h-full overflow-y-auto bg-base-200" data-testid="driver-orders">
    <div className="mx-auto w-full max-w-3xl space-y-4 p-3 sm:p-5">
      <section className="rounded-2xl bg-primary p-5 text-primary-content shadow-sm"><div className="flex items-center gap-3"><Truck className="h-7 w-7" /><div><p className="text-xs font-semibold uppercase tracking-wider opacity-80">Reparto</p><h2 className="text-2xl font-bold">Mis entregas</h2></div></div><p className="mt-2 text-sm opacity-85">Sólo aparecen los pedidos asignados a tu usuario. El backend valida cada cambio.</p></section>
      <div className="flex items-end gap-2 rounded-2xl border border-base-300 bg-base-100 p-3"><label className="form-control flex-1"><span className="label-text text-xs">Fecha</span><input className="input input-bordered w-full" type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label><button type="button" className="btn btn-outline" onClick={load} disabled={loading} aria-label="Actualizar repartos"><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /></button></div>
      {error ? <div role="alert" className="alert alert-error"><span>{error}</span></div> : null}{message ? <div role="status" className="alert alert-success"><span>{message}</span></div> : null}
      {loading && !orders.length ? <div className="grid min-h-48 place-items-center"><span className="loading loading-spinner loading-lg" /></div> : orders.length ? <div className="space-y-4">{orders.map((order) => {
        const locked = orderIsLocked(order);
        const actionable = order.fulfillmentStatus === "assigned" && !locked;
        return <OrderCard key={order.id} order={order} compact onDetail={openDetail} actions={actionable ? <div className="grid w-full grid-cols-2 gap-2 sm:w-auto"><button type="button" className="btn btn-success min-h-12" disabled={busyId === order.id} onClick={() => mark(order, true)}>Entregado</button><button type="button" className="btn btn-error btn-outline min-h-12" disabled={busyId === order.id} onClick={() => mark(order, false)}>No entregado</button></div> : locked ? <span className="text-xs font-medium opacity-65">Pedido histórico: la caja está cerrada.</span> : null} />;
      })}</div> : <div className="rounded-2xl border border-dashed border-base-300 bg-base-100 p-10 text-center"><Truck className="mx-auto h-9 w-9 opacity-35" /><p className="mt-3 font-medium">No tenés entregas asignadas para esta fecha.</p></div>}
      <OrderDetailModal detail={detail} loading={detailLoading} onClose={() => setDetail(null)} />
    </div>
  </div>;
}
