import { ExternalLink, LockKeyhole } from "lucide-react";
import { formatArsCents, orderIsLocked, orderStatus, whatsappLink } from "../../lib/orders.js";

export default function OrderCard({ order, actions = null, compact = false, onDetail }) {
  const status = orderStatus(order.fulfillmentStatus);
  const locked = orderIsLocked(order);
  const whatsapp = whatsappLink(order.customer?.phoneE164);
  return <article className={`rounded-2xl border bg-base-100 shadow-sm ${locked ? "border-base-300 opacity-85" : "border-base-300"}`} data-testid="order-card">
    <div className={compact ? "p-4" : "p-5"}>
      <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="truncate font-bold">{order.customer?.name || "Cliente sin nombre"}</h3><p className="mt-1 text-sm opacity-70">{order.customer?.address || "Sin dirección"}</p></div><strong className="shrink-0 text-lg tabular-nums">{formatArsCents(order.totalAmountCents)}</strong></div>
      <div className="mt-3 flex flex-wrap gap-2"><span className={`badge ${status.tone}`}>{status.label}</span>{locked ? <span className="badge badge-neutral gap-1"><LockKeyhole className="h-3 w-3" /> Caja cerrada</span> : <span className="badge badge-outline">Caja abierta</span>}</div>
      <div className="mt-4 grid gap-2 text-sm sm:grid-cols-2"><p><span className="opacity-60">Entrega:</span> {order.deliveryDateKey}</p><p><span className="opacity-60">Repartidor:</span> {order.delivery?.name || order.delivery?.email || "Sin asignar"}</p><p><span className="opacity-60">Vendedor:</span> {order.seller?.name || order.seller?.email || "—"}</p><p><span className="opacity-60">Medio de pago:</span> {order.paymentMethod?.label || "Efectivo"}</p><p><span className="opacity-60">Revisión:</span> {order.revision}</p></div>
      <ul className="mt-3 space-y-1 text-sm">{(order.items || []).map((item) => <li key={item.productId} className="flex justify-between gap-3"><span className="truncate">{item.nameSnapshot || item.productId}</span><span className="shrink-0 font-medium">× {item.quantity}</span></li>)}</ul>
      {order.customer?.notes ? <p className="mt-3 rounded-lg bg-base-200 p-2 text-sm"><span className="font-medium">Observaciones:</span> {order.customer.notes}</p> : null}
      <div className="mt-4 flex flex-wrap gap-2"><button type="button" className="btn btn-sm btn-outline" onClick={() => onDetail?.(order.id)}>Ver detalle</button>{whatsapp ? <a className="btn btn-sm btn-ghost" href={whatsapp} target="_blank" rel="noreferrer">WhatsApp <ExternalLink className="h-3.5 w-3.5" /></a> : null}{actions}</div>
    </div>
  </article>;
}
