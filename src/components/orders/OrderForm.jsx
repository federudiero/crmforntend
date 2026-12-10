import { useEffect, useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import {
  emptyOrderDraft,
  basisPointsToPercent,
  estimateOrderPayment,
  formatArsCents,
  orderDraftPayload,
  orderToDraft,
  validateOrderDraft,
} from "../../lib/orders.js";

export default function OrderForm({ products = [], paymentSettings, initialOrder = null, defaultDate, saving = false, onSubmit, onCancel }) {
  const [draft, setDraft] = useState(() => initialOrder ? orderToDraft(initialOrder) : emptyOrderDraft(defaultDate));
  const [errors, setErrors] = useState([]);
  const availableProducts = useMemo(() => {
    const known = new Map(products.map((product) => [product.id, product]));
    for (const item of initialOrder?.items || []) {
      if (!known.has(item.productId)) known.set(item.productId, {
        id: item.productId,
        name: item.nameSnapshot || item.productId,
        sku: item.skuSnapshot || null,
        priceCents: item.unitPriceCents,
        historical: true,
      });
    }
    return [...known.values()].sort((left, right) => left.name.localeCompare(right.name, "es"));
  }, [initialOrder, products]);

  useEffect(() => {
    setDraft(initialOrder ? orderToDraft(initialOrder) : emptyOrderDraft(defaultDate));
    setErrors([]);
  }, [defaultDate, initialOrder]);

  const updateCustomer = (key, value) => setDraft((current) => ({
    ...current,
    customer: { ...current.customer, [key]: value },
  }));
  const updateItem = (index, key, value) => setDraft((current) => ({
    ...current,
    items: current.items.map((item, itemIndex) => itemIndex === index ? { ...item, [key]: value } : item),
  }));
  const removeItem = (index) => setDraft((current) => ({
    ...current,
    items: current.items.filter((_, itemIndex) => itemIndex !== index),
  }));

  const submit = (event) => {
    event.preventDefault();
    const nextErrors = validateOrderDraft(draft, availableProducts, paymentSettings?.methods);
    setErrors(nextErrors);
    if (nextErrors.length) return;
    onSubmit?.(orderDraftPayload(draft));
  };
  const estimate = estimateOrderPayment(draft, availableProducts, paymentSettings?.methods);

  return (
    <form onSubmit={submit} className="space-y-5" data-testid="order-form">
      {errors.length ? <div role="alert" className="alert alert-error"><ul className="list-disc pl-5">{errors.map((error) => <li key={error}>{error}</li>)}</ul></div> : null}
      <div className="grid gap-3 md:grid-cols-2">
        <label className="form-control"><span className="label-text mb-1">Cliente</span><input className="input input-bordered" maxLength="160" required value={draft.customer.name} onChange={(event) => updateCustomer("name", event.target.value)} /></label>
        <label className="form-control"><span className="label-text mb-1">Teléfono</span><input className="input input-bordered" inputMode="tel" maxLength="40" required value={draft.customer.phone} onChange={(event) => updateCustomer("phone", event.target.value)} placeholder="+54 9…" /></label>
        <label className="form-control md:col-span-2"><span className="label-text mb-1">Dirección manual</span><input className="input input-bordered" maxLength="300" required value={draft.customer.address} onChange={(event) => updateCustomer("address", event.target.value)} /></label>
        <label className="form-control"><span className="label-text mb-1">Fecha de entrega</span><input className="input input-bordered" type="date" required value={draft.deliveryDateKey} onChange={(event) => setDraft((current) => ({ ...current, deliveryDateKey: event.target.value }))} /></label>
        <label className="form-control"><span className="label-text mb-1">Observaciones</span><input className="input input-bordered" maxLength="1000" value={draft.customer.notes} onChange={(event) => updateCustomer("notes", event.target.value)} /></label>
      </div>

      <fieldset className="space-y-3">
        <div className="flex items-center justify-between gap-3"><legend className="font-semibold">Productos</legend><button type="button" className="btn btn-sm btn-outline" onClick={() => setDraft((current) => ({ ...current, items: [...current.items, { productId: "", quantity: 1 }] }))}><Plus className="h-4 w-4" /> Agregar</button></div>
        {draft.items.map((item, index) => {
          const product = availableProducts.find((entry) => entry.id === item.productId);
          return <div key={`${index}-${item.productId}`} className="grid gap-2 rounded-xl border border-base-300 bg-base-200/40 p-3 sm:grid-cols-[minmax(0,1fr)_120px_auto]">
            <label className="form-control"><span className="label-text text-xs">Producto</span><select aria-label={`Producto ${index + 1}`} className="select select-bordered" value={item.productId} onChange={(event) => updateItem(index, "productId", event.target.value)}><option value="">Seleccionar…</option>{availableProducts.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}{entry.sku ? ` · ${entry.sku}` : ""}{entry.historical ? " · histórico" : ""} · {formatArsCents(entry.priceCents)}</option>)}</select></label>
            <label className="form-control"><span className="label-text text-xs">Cantidad</span><input aria-label={`Cantidad ${index + 1}`} className="input input-bordered" type="number" min="1" step="1" value={item.quantity} onChange={(event) => updateItem(index, "quantity", event.target.value)} /></label>
            <button type="button" className="btn btn-ghost self-end" aria-label={`Quitar producto ${index + 1}`} disabled={draft.items.length === 1} onClick={() => removeItem(index)}><Trash2 className="h-4 w-4" /></button>
            {product ? <p className="text-xs opacity-65 sm:col-span-3">Referencia visual: {formatArsCents(product.priceCents)} × {Number(item.quantity) || 0} = {formatArsCents((product.priceCents || 0) * (Number(item.quantity) || 0))}</p> : null}
          </div>;
        })}
      </fieldset>

      <label className="form-control"><span className="label-text mb-1">Medio de pago</span><select className="select select-bordered" value={draft.paymentMethodId} onChange={(event) => setDraft((current) => ({ ...current, paymentMethodId: event.target.value }))}>{Object.values(paymentSettings?.methods || {}).map((method) => <option key={method.id} value={method.id}>{method.label}{method.surchargeBasisPoints ? ` · ${basisPointsToPercent(method.surchargeBasisPoints)}%` : ""}</option>)}</select></label>

      <div className="rounded-xl border border-info/30 bg-info/10 p-3 text-sm">
        <div className="grid gap-1 sm:grid-cols-3"><span>Subtotal: <strong>{formatArsCents(estimate.productSubtotalCents)}</strong></span><span>Recargo: <strong>{formatArsCents(estimate.surchargeCents)}</strong></span><span>Total estimado: <strong>{formatArsCents(estimate.totalAmountCents)}</strong></span></div>
        <p className="mt-1 opacity-70">El importe definitivo y el porcentaje histórico los recalcula y valida el backend al guardar.</p>
      </div>
      <div className="flex flex-wrap justify-end gap-2"><button type="button" className="btn btn-ghost" onClick={onCancel} disabled={saving}>Cancelar</button><button type="submit" className="btn btn-primary" disabled={saving}>{saving ? "Guardando…" : initialOrder ? "Guardar cambios" : "Crear pedido"}</button></div>
    </form>
  );
}
