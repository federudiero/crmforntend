import { BarChart3, PackageCheck, Truck } from "lucide-react";
import { formatArsCents } from "../../lib/orders.js";

function Ranking({ title, rows = [], label, value }) {
  return <section className="rounded-xl border border-base-300 bg-base-100 p-4"><h4 className="font-semibold">{title}</h4>{rows.length ? <div className="mt-3 space-y-2">{rows.slice(0, 8).map((row) => <div key={row.key} className="flex items-center justify-between gap-3 text-sm"><span className="truncate">{label(row)}</span><strong className="shrink-0 tabular-nums">{value(row)}</strong></div>)}</div> : <p className="mt-3 text-sm opacity-60">Sin ventas cerradas en el período.</p>}</section>;
}

export default function OrderStatisticsPanel({ orders }) {
  if (!orders) return null;
  const sales = orders.sales || {};
  const operations = orders.operations || {};
  const breakdowns = orders.breakdowns || {};
  return <section className="space-y-4 rounded-2xl border border-primary/20 bg-primary/5 p-4 md:p-5" aria-label="Estadísticas del módulo de pedidos" data-testid="order-statistics">
    <div><div className="flex items-center gap-2"><BarChart3 className="h-5 w-5 text-primary" /><h3 className="font-semibold">Ventas del módulo de pedidos</h3></div><p className="mt-1 text-xs opacity-65">Fuente independiente: pedidos entregados y consolidados al cerrar caja. No modifica la conversión comercial.</p></div>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      {[
        ["Entregados y cerrados", sales.closedDeliveredCount || 0],
        ["No entregados", operations.notDeliveredCount || 0],
        ["Facturación cerrada", formatArsCents(sales.grossAmountCents)],
        ["Unidades vendidas", sales.units || 0],
        ["Ticket promedio", formatArsCents(sales.averageTicketCents)],
        ["Cajas cerradas", operations.cashClosuresCount || 0],
      ].map(([label, value]) => <div key={label} className="rounded-xl bg-base-100 p-3 shadow-sm"><span className="text-xs opacity-60">{label}</span><strong className="mt-1 block text-xl tabular-nums">{value}</strong></div>)}
    </div>
    <div className="grid gap-3 xl:grid-cols-4">
      <Ranking title="Por vendedor" rows={breakdowns.bySeller} label={(row) => row.name || row.email || "Sin vendedor"} value={(row) => formatArsCents(row.grossAmountCents)} />
      <Ranking title="Por repartidor" rows={breakdowns.byDriver} label={(row) => row.name || row.email || "Sin repartidor"} value={(row) => formatArsCents(row.grossAmountCents)} />
      <Ranking title="Por producto" rows={breakdowns.byProduct} label={(row) => row.name || row.productId} value={(row) => `${row.quantity} u. · ${formatArsCents(row.grossAmountCents)}`} />
      <Ranking title="Evolución diaria" rows={breakdowns.byDay} label={(row) => row.deliveryDateKey} value={(row) => `${row.orders} · ${formatArsCents(row.grossAmountCents)}`} />
    </div>
    <div className="grid gap-3 sm:grid-cols-2"><div className="flex items-center gap-3 rounded-xl bg-base-100 p-3"><PackageCheck className="h-5 w-5 text-success" /><div><span className="text-xs opacity-60">Pedidos cerrados</span><strong className="block">{operations.closedOrderCount || 0}</strong></div></div><div className="flex items-center gap-3 rounded-xl bg-base-100 p-3"><Truck className="h-5 w-5 text-info" /><div><span className="text-xs opacity-60">Efectividad de entrega</span><strong className="block">{Number(operations.deliveryRatePercent || 0).toFixed(1)}%</strong></div></div></div>
  </section>;
}
