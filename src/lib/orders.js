export const ORDER_STATUSES = {
  pending_assignment: { label: "Pendiente de asignación", tone: "badge-warning" },
  assigned: { label: "Asignado", tone: "badge-info" },
  delivered: { label: "Entregado", tone: "badge-success" },
  not_delivered: { label: "No entregado", tone: "badge-error" },
};

export const DEFAULT_PAYMENT_METHODS = {
  cash: { id: "cash", label: "Efectivo", surchargeBasisPoints: 0, configurable: false },
  bank_transfer: { id: "bank_transfer", label: "Transferencia", surchargeBasisPoints: 0, configurable: false },
  bank_transfer_surcharge: { id: "bank_transfer_surcharge", label: "Transferencia con recargo", surchargeBasisPoints: 1000, configurable: true },
  card: { id: "card", label: "Tarjeta", surchargeBasisPoints: 1000, configurable: true },
};

export function argentinaDayKey(value = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(value);
}

export function formatArsCents(value) {
  return new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS" })
    .format(Number.isSafeInteger(value) ? value / 100 : 0);
}

export function orderStatus(value) {
  return ORDER_STATUSES[value] || { label: value || "Sin estado", tone: "badge-ghost" };
}

export function orderIsLocked(order) {
  return order?.locked === true || order?.cashStatus === "closed";
}

export function orderCanEdit(order) {
  return Boolean(order && !orderIsLocked(order) && !["delivered", "not_delivered"].includes(order.fulfillmentStatus));
}

export function orderCanChangeDelivery(order) {
  return Boolean(order && !orderIsLocked(order) && ["assigned", "delivered", "not_delivered"].includes(order.fulfillmentStatus));
}

export function whatsappLink(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  return digits.length >= 8 ? `https://wa.me/${digits}` : null;
}

export function newRequestId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `request-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export function emptyOrderDraft(date = argentinaDayKey()) {
  return {
    deliveryDateKey: date,
    customer: { name: "", phone: "", address: "", notes: "" },
    items: [{ productId: "", quantity: 1 }],
    paymentMethodId: "cash",
  };
}

export function orderToDraft(order) {
  return {
    deliveryDateKey: order.deliveryDateKey,
    customer: {
      name: order.customer?.name || "",
      phone: order.customer?.phoneE164 || "",
      address: order.customer?.address || "",
      notes: order.customer?.notes || "",
    },
    items: (order.items || []).map((item) => ({ productId: item.productId, quantity: item.quantity })),
    paymentMethodId: order.paymentMethod?.id || "cash",
  };
}

export function validateOrderDraft(draft, products = [], paymentMethods = DEFAULT_PAYMENT_METHODS) {
  const errors = [];
  if (!String(draft?.customer?.name || "").trim()) errors.push("Ingresá el nombre del cliente.");
  const phone = String(draft?.customer?.phone || "").trim();
  const phoneDigits = phone.replace(/\D/g, "");
  if (!/^\+?[\d\s().-]+$/.test(phone) || phoneDigits.length < 8 || phoneDigits.length > 15) errors.push("Ingresá un teléfono válido.");
  if (!String(draft?.customer?.address || "").trim()) errors.push("Ingresá la dirección.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(draft?.deliveryDateKey || ""))) errors.push("Seleccioná una fecha de entrega.");
  if (!Array.isArray(draft?.items) || draft.items.length === 0) errors.push("Agregá al menos un producto.");
  const available = new Set(products.map((product) => product.id));
  const seen = new Set();
  for (const item of draft?.items || []) {
    if (!available.has(item.productId)) errors.push("Seleccioná un producto válido del catálogo.");
    if (seen.has(item.productId) && item.productId) errors.push("No repitas productos en el mismo pedido.");
    if (!Number.isSafeInteger(Number(item.quantity)) || Number(item.quantity) < 1) errors.push("Las cantidades deben ser enteras mayores a cero.");
    seen.add(item.productId);
  }
  if (!Object.hasOwn(paymentMethods || {}, draft?.paymentMethodId)) errors.push("Seleccioná un medio de pago válido.");
  return [...new Set(errors)];
}

export function orderDraftPayload(draft) {
  return {
    deliveryDateKey: draft.deliveryDateKey,
    customer: {
      name: String(draft.customer.name).trim(),
      phone: String(draft.customer.phone).trim(),
      address: String(draft.customer.address).trim(),
      notes: String(draft.customer.notes || "").trim(),
    },
    items: draft.items.map((item) => ({ productId: item.productId, quantity: Number(item.quantity) })),
    paymentMethodId: draft.paymentMethodId,
  };
}

export function estimateOrderPayment(draft, products = [], paymentMethods = DEFAULT_PAYMENT_METHODS) {
  const productSubtotalCents = estimatedOrderTotal(draft, products);
  const method = paymentMethods?.[draft?.paymentMethodId] || DEFAULT_PAYMENT_METHODS.cash;
  const basisPoints = Number.isSafeInteger(method?.surchargeBasisPoints) ? method.surchargeBasisPoints : 0;
  const surchargeCents = Number((BigInt(productSubtotalCents) * BigInt(basisPoints) + 5000n) / 10_000n);
  return { productSubtotalCents, surchargeCents, totalAmountCents: productSubtotalCents + surchargeCents, method };
}

export function basisPointsToPercent(value) {
  return (Number.isSafeInteger(value) ? value / 100 : 0).toLocaleString("es-AR", { maximumFractionDigits: 2 });
}

export function percentInputToBasisPoints(value) {
  const normalized = String(value ?? "").trim().replace(",", ".");
  if (!/^\d{1,3}(?:\.\d{1,2})?$/.test(normalized)) return null;
  const [whole, decimals = ""] = normalized.split(".");
  const result = Number(whole) * 100 + Number(decimals.padEnd(2, "0"));
  return Number.isSafeInteger(result) && result >= 0 && result <= 10_000 ? result : null;
}

export function estimatedOrderTotal(draft, products = []) {
  const prices = new Map(products.map((product) => [product.id, product.priceCents]));
  return (draft?.items || []).reduce((total, item) => {
    const price = prices.get(item.productId);
    const quantity = Number(item.quantity);
    return total + (Number.isSafeInteger(price) && Number.isSafeInteger(quantity) ? price * quantity : 0);
  }, 0);
}

export function cashCloseBlockers(preview) {
  if (!preview) return ["PREVIEW_REQUIRED"];
  const blockers = [];
  if (preview.status === "closed") blockers.push("DAY_ALREADY_CLOSED");
  if (!Number.isSafeInteger(preview.orderCount) || preview.orderCount < 1) blockers.push("EMPTY_DAY");
  if (preview.unresolvedCount > 0) blockers.push("UNRESOLVED_ORDERS");
  if (preview.operationalLimit?.compatible !== true) blockers.push("TRANSACTION_LIMIT");
  if ((preview.productDeductions || []).some((product) => !product.exists || !product.sufficient || product.currentStock == null)) blockers.push("INVENTORY_CONFLICT");
  return blockers;
}

export function cashClosePaymentRows(summary) {
  const stored = summary?.deliveredByPaymentMethodCents;
  const amounts = stored && typeof stored === "object" ? stored : null;
  return Object.values(DEFAULT_PAYMENT_METHODS).map((method) => ({
    id: method.id,
    label: method.label,
    amountCents: amounts && Number.isSafeInteger(amounts[method.id]) ? amounts[method.id] : null,
  }));
}
