import { formatArsCents, orderIsLocked, orderStatus, whatsappLink } from "../../lib/orders.js";

export default function OrderDetailModal({ detail, loading, onClose }) {
  if (!detail && !loading) return null;
  const order = detail?.order;
  const status = orderStatus(order?.fulfillmentStatus);
  const whatsapp = whatsappLink(order?.customer?.phoneE164);
  return <div className="modal modal-open" role="dialog" aria-modal="true" aria-label="Detalle del pedido">
    <div className="modal-box max-w-3xl">
      <div className="flex items-start justify-between gap-3"><div><h3 className="text-xl font-bold">Detalle del pedido</h3>{order ? <p className="text-xs opacity-60">{order.id}</p> : null}</div><button type="button" className="btn btn-sm btn-ghost" onClick={onClose} aria-label="Cerrar detalle">✕</button></div>
      {loading ? <div className="grid min-h-48 place-items-center"><span className="loading loading-spinner loading-lg" /></div> : order ? <div className="mt-5 space-y-5">
        <div className="flex flex-wrap gap-2"><span className={`badge ${status.tone}`}>{status.label}</span>{orderIsLocked(order) ? <span className="badge badge-neutral">Caja cerrada · bloqueado</span> : <span className="badge badge-outline">Caja abierta</span>}</div>
        <div className="grid gap-3 rounded-xl bg-base-200 p-4 sm:grid-cols-2"><div><p className="text-xs opacity-60">Cliente</p><strong>{order.customer?.name}</strong><p>{order.customer?.phoneE164}</p></div><div><p className="text-xs opacity-60">Entrega</p><strong>{order.deliveryDateKey}</strong><p>{order.customer?.address}</p></div>{order.customer?.notes ? <div className="sm:col-span-2"><p className="text-xs opacity-60">Observaciones</p><p>{order.customer.notes}</p></div> : null}</div>
        <div className="overflow-x-auto"><table className="table table-sm"><thead><tr><th>Producto</th><th>Cantidad</th><th>Unitario</th><th>Subtotal</th></tr></thead><tbody>{(order.items || []).map((item) => <tr key={item.productId}><td>{item.nameSnapshot}<div className="text-xs opacity-60">{item.skuSnapshot || item.productId}</div></td><td>{item.quantity}</td><td>{formatArsCents(item.unitPriceCents)}</td><td>{formatArsCents(item.lineTotalCents)}</td></tr>)}</tbody><tfoot><tr><th colSpan="3">Subtotal de productos</th><th>{formatArsCents(order.productSubtotalCents ?? order.totalAmountCents)}</th></tr><tr><th colSpan="3">Recargo · {order.paymentMethod?.label || "Efectivo"}</th><th>{formatArsCents(order.surchargeCents || 0)}</th></tr><tr><th colSpan="3">Total a cobrar</th><th>{formatArsCents(order.totalAmountCents)}</th></tr></tfoot></table></div>
        <div><p className="mb-2 font-semibold">Responsables</p><p className="text-sm">Vendedor: {order.seller?.name || order.seller?.email || "—"}</p><p className="text-sm">Repartidor: {order.delivery?.name || order.delivery?.email || "Sin asignar"}</p></div>
        {whatsapp ? <a className="btn btn-outline btn-sm" href={whatsapp} target="_blank" rel="noreferrer">Abrir WhatsApp</a> : null}
        <div><p className="mb-2 font-semibold">Historial</p>{detail.history?.length ? <ul className="timeline timeline-vertical timeline-compact">{detail.history.map((event) => <li key={event.id}><div className="timeline-middle">●</div><div className="timeline-end mb-4"><strong>{event.type}</strong><p className="text-xs opacity-60">Revisión {event.revision} · {event.createdAt ? new Date(event.createdAt).toLocaleString("es-AR") : "fecha pendiente"}</p></div><hr /></li>)}</ul> : <p className="text-sm opacity-60">Sin eventos disponibles.</p>}</div>
      </div> : null}
    </div>
    <button type="button" className="modal-backdrop" onClick={onClose}>Cerrar</button>
  </div>;
}
