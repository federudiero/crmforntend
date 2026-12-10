import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, RefreshCw } from "lucide-react";
import { closeCashDay, getCashClose, listCashClosures, previewCashClose } from "../../services/orderManagement.js";
import { argentinaDayKey, cashCloseBlockers, cashClosePaymentRows, formatArsCents, newRequestId } from "../../lib/orders.js";

function PaymentBreakdown({ summary }) {
  const rows = cashClosePaymentRows(summary);
  if (rows.some((method) => method.amountCents === null)) return <div><h4 className="mb-2 font-semibold">Cobros por medio de pago</h4><div className="alert alert-warning"><span>Desglose no disponible para este cierre histórico: no se atribuyen importes sin evidencia del medio original.</span></div></div>;
  return <div><h4 className="mb-2 font-semibold">Cobros por medio de pago</h4><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{rows.map((method) => <div key={method.id} className="rounded-xl bg-base-200 p-3"><span className="text-xs opacity-60">{method.label}</span><strong className="mt-1 block text-lg tabular-nums">{formatArsCents(method.amountCents)}</strong></div>)}</div></div>;
}

export default function CashClosePanel() {
  const [date, setDate] = useState(() => argentinaDayKey());
  const [preview, setPreview] = useState(null);
  const [closures, setClosures] = useState([]);
  const [closed, setClosed] = useState(null);
  const [requestId, setRequestId] = useState("");
  const [loading, setLoading] = useState(false);
  const [closing, setClosing] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadHistory = useCallback(async () => {
    try { setClosures((await listCashClosures()).closures || []); }
    catch (historyError) { setError(historyError?.message || "No se pudo consultar el historial de cierres."); }
  }, []);
  useEffect(() => { loadHistory(); }, [loadHistory]);
  useEffect(() => { setPreview(null); setClosed(null); setRequestId(""); setUncertain(false); setError(""); setMessage(""); }, [date]);

  const loadPreview = async () => {
    setLoading(true); setError(""); setMessage(""); setUncertain(false); setClosed(null);
    try {
      const result = await previewCashClose(date);
      setPreview(result.preview);
      setRequestId(newRequestId());
      if (result.preview?.status === "closed") await verifyStatus();
    } catch (previewError) { setPreview(null); setError(previewError?.message || "No se pudo preparar el cierre."); }
    finally { setLoading(false); }
  };

  const verifyStatus = async () => {
    setLoading(true); setError("");
    try {
      const result = await getCashClose(date);
      setClosed(result.closure); setUncertain(false); setMessage("El backend confirmó que la caja está cerrada.");
      await loadHistory();
    } catch (statusError) {
      if (statusError?.status === 404) setMessage("No existe un cierre confirmado para esta fecha.");
      else setError(statusError?.message || "No se pudo verificar el estado real.");
    } finally { setLoading(false); }
  };

  const canClose = Boolean(preview && cashCloseBlockers(preview).length === 0 && requestId && !closing && !uncertain);

  const closeDay = async () => {
    if (!canClose) return;
    const confirmed = window.confirm(`Vas a cerrar la caja del ${date}. Se bloquearán ${preview.orderCount} pedidos y se descontará stock sólo de los entregados. Esta acción no se puede deshacer. ¿Continuar?`);
    if (!confirmed) return;
    setClosing(true); setError(""); setMessage(""); setUncertain(false);
    try {
      const result = await closeCashDay({ deliveryDateKey: date, requestId, expectedDayRevision: preview.dayRevision, expectedOrderSetHash: preview.orderSetHash });
      setClosed(result.closure); setPreview((current) => current ? { ...current, status: "closed" } : current);
      setMessage(result.duplicate ? "El cierre ya había sido confirmado con esta solicitud." : "Caja cerrada correctamente.");
      await loadHistory();
    } catch (closeError) {
      if (!closeError?.status || closeError.status >= 500) {
        setUncertain(true);
        setError("La respuesta del cierre no es concluyente. No se reintentará automáticamente: verificá el estado real.");
      } else {
        setError(closeError?.message || "No se pudo cerrar la caja.");
        if (["DAY_ALREADY_CLOSED", "REVISION_CONFLICT", "ORDER_SET_CONFLICT"].includes(closeError?.code)) setUncertain(true);
      }
    } finally { setClosing(false); }
  };

  return <div className="space-y-5" data-testid="cash-close-panel">
    <header><p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Gestión de pedidos</p><h2 className="mt-1 text-2xl font-bold">Cierre de caja</h2><p className="mt-1 text-sm opacity-65">El stock se descuenta en una única transacción y sólo por pedidos entregados.</p></header>
    <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-base-300 bg-base-100 p-4"><label className="form-control"><span className="label-text text-xs">Fecha operativa</span><input className="input input-bordered" type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label><button type="button" className="btn btn-primary" onClick={loadPreview} disabled={loading || closing}>{loading ? <span className="loading loading-spinner loading-sm" /> : <RefreshCw className="h-4 w-4" />} Preparar cierre</button>{uncertain || preview?.status === "closed" ? <button type="button" className="btn btn-outline" onClick={verifyStatus} disabled={loading}>Verificar estado real</button> : null}</div>
    {error ? <div role="alert" className="alert alert-error"><AlertTriangle className="h-5 w-5" /><span>{error}</span></div> : null}{message ? <div role="status" className="alert alert-info"><span>{message}</span></div> : null}
    {closed ? <section className="space-y-5 rounded-2xl border border-success/40 bg-success/10 p-5"><div className="flex items-center gap-2 text-success"><CheckCircle2 className="h-6 w-6" /><h3 className="text-lg font-bold">Caja cerrada y bloqueada</h3></div><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"><div><span className="text-xs opacity-60">Pedidos</span><strong className="block text-xl">{closed.orderCount}</strong></div><div><span className="text-xs opacity-60">Entregados</span><strong className="block text-xl">{closed.deliveredCount}</strong></div><div><span className="text-xs opacity-60">Subtotal productos</span><strong className="block text-xl">{formatArsCents(closed.deliveredProductSubtotalCents ?? closed.deliveredTotalCents)}</strong></div><div><span className="text-xs opacity-60">Recargos</span><strong className="block text-xl">{formatArsCents(closed.deliveredSurchargeCents || 0)}</strong></div><div><span className="text-xs opacity-60">Facturación entregada</span><strong className="block text-xl">{formatArsCents(closed.deliveredTotalCents)}</strong></div></div><PaymentBreakdown summary={closed} /></section> : null}
    {preview && !closed ? <section className="space-y-5 rounded-2xl border border-base-300 bg-base-100 p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-lg font-bold">Vista previa · {preview.deliveryDateKey}</h3><p className="text-xs opacity-60">Revisión diaria {preview.dayRevision}</p></div><span className={`badge ${preview.status === "closed" ? "badge-neutral" : "badge-success"}`}>{preview.status === "closed" ? "Cerrada" : "Abierta"}</span></div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[["Pedidos", preview.orderCount], ["Entregados", preview.deliveredCount], ["No entregados", preview.notDeliveredCount], ["Sin resolver", preview.unresolvedCount], ["Subtotal productos", formatArsCents(preview.deliveredProductSubtotalCents ?? preview.deliveredTotalCents)], ["Recargos", formatArsCents(preview.deliveredSurchargeCents || 0)], ["Total entregado", formatArsCents(preview.deliveredTotalCents)]].map(([label, value]) => <div key={label} className="rounded-xl bg-base-200 p-3"><span className="text-xs opacity-60">{label}</span><strong className="mt-1 block text-xl">{value}</strong></div>)}</div>
      <PaymentBreakdown summary={preview} />
      {preview.unresolvedCount > 0 ? <div className="alert alert-warning"><span>Todos los pedidos deben quedar como Entregado o No entregado antes del cierre.</span></div> : null}
      {!preview.operationalLimit?.compatible ? <div className="alert alert-error"><span>El cierre excede el límite transaccional seguro informado por el backend.</span></div> : null}
      <div><h4 className="mb-2 font-semibold">Descuento de stock proyectado</h4><div className="overflow-x-auto"><table className="table table-sm"><thead><tr><th>Producto</th><th>Cantidad</th><th>Stock actual</th><th>Proyectado</th><th>Control</th></tr></thead><tbody>{(preview.productDeductions || []).map((product) => <tr key={product.productId}><td>{product.name || product.productId}<div className="text-xs opacity-60">{product.sku || "Sin SKU"}</div></td><td>{product.quantity}</td><td>{product.currentStock ?? "—"}</td><td>{product.resultingStock ?? "—"}</td><td>{product.warning ? <span className={`badge ${product.warning === "PRODUCT_INACTIVE" ? "badge-warning" : "badge-error"}`}>{product.warning}</span> : <span className="badge badge-success">Verificado</span>}</td></tr>)}</tbody></table>{!preview.productDeductions?.length ? <p className="py-4 text-sm opacity-60">No hay productos a descontar.</p> : null}</div></div>
      <div className="flex justify-end"><button type="button" className="btn btn-error" disabled={!canClose} onClick={closeDay}>{closing ? "Cerrando…" : "Confirmar cierre definitivo"}</button></div>
    </section> : null}
    <section className="rounded-2xl border border-base-300 bg-base-100 p-5"><div className="flex items-center justify-between gap-3"><h3 className="font-semibold">Historial de cierres</h3><button type="button" className="btn btn-xs btn-ghost" onClick={loadHistory}>Actualizar</button></div>{closures.length ? <div className="mt-3 overflow-x-auto"><table className="table table-sm"><thead><tr><th>Fecha</th><th>Pedidos</th><th>Entregados</th><th>No entregados</th><th>Efectivo</th><th>Transferencia</th><th>Transferencia c/recargo</th><th>Tarjeta</th><th>Subtotal</th><th>Recargos</th><th>Total</th><th /></tr></thead><tbody>{closures.map((closure) => { const payments = Object.fromEntries(cashClosePaymentRows(closure).map((method) => [method.id, method.amountCents])); const payment = (value) => value === null ? "No disponible" : formatArsCents(value); return <tr key={closure.id}><td>{closure.deliveryDateKey}</td><td>{closure.orderCount}</td><td>{closure.deliveredCount}</td><td>{closure.notDeliveredCount}</td><td>{payment(payments.cash)}</td><td>{payment(payments.bank_transfer)}</td><td>{payment(payments.bank_transfer_surcharge)}</td><td>{payment(payments.card)}</td><td>{formatArsCents(closure.deliveredProductSubtotalCents ?? closure.deliveredTotalCents)}</td><td>{formatArsCents(closure.deliveredSurchargeCents || 0)}</td><td>{formatArsCents(closure.deliveredTotalCents)}</td><td><button type="button" className="btn btn-xs btn-ghost" onClick={() => { setDate(closure.deliveryDateKey); setClosed(closure); setPreview(null); }}>Ver</button></td></tr>; })}</tbody></table></div> : <p className="mt-3 text-sm opacity-60">No hay cierres registrados.</p>}</section>
  </div>;
}
