const DAY = "2026-12-02";
const KEY = "orders-e2e-state-v1";
const copy = (value) => structuredClone(value);
const products = [
  { id: "paint", name: "Pintura 20 L", sku: "P-20", unit: "balde", priceCents: 125000, active: true },
  { id: "brush", name: "Pincel", sku: "PI-1", unit: "unidad", priceCents: 1500, active: true },
];
const drivers = [{ uid: "driver-1", name: "Repartidor Uno", email: "driver@example.test", active: true }];
const defaultPaymentSettings = { schemaVersion: 1, revision: 0, methods: {
  cash: { id: "cash", label: "Efectivo", surchargeBasisPoints: 0, configurable: false },
  bank_transfer: { id: "bank_transfer", label: "Transferencia", surchargeBasisPoints: 0, configurable: false },
  bank_transfer_surcharge: { id: "bank_transfer_surcharge", label: "Transferencia con recargo", surchargeBasisPoints: 1000, configurable: true },
  card: { id: "card", label: "Tarjeta", surchargeBasisPoints: 1000, configurable: true },
} };

function initialState() { return { sequence: 0, stock: { paint: 20, brush: 40 }, orders: [], closures: [], sales: [], events: {}, paymentSettings: copy(defaultPaymentSettings) }; }
function read() { try { return JSON.parse(localStorage.getItem(KEY)) || initialState(); } catch { return initialState(); } }
function write(state) { localStorage.setItem(KEY, JSON.stringify(state)); }
function failure(message, status = 409, code = "CONFLICT") { return Object.assign(new Error(message), { status, code }); }
function actorRole() { return window.__ORDER_TEST_ROLE__ || "seller"; }
function itemSnapshots(items) {
  return items.map((item) => {
    const product = products.find((entry) => entry.id === item.productId);
    if (!product || !Number.isInteger(item.quantity) || item.quantity < 1) throw failure("Producto o cantidad inválida", 422, "INVALID_ITEM");
    return { productId: product.id, skuSnapshot: product.sku, nameSnapshot: product.name, unitSnapshot: product.unit,
      quantity: item.quantity, unitPriceCents: product.priceCents, lineTotalCents: product.priceCents * item.quantity };
  });
}
function visible(state, day) {
  const role = actorRole();
  return state.orders.filter((order) => order.deliveryDateKey === day)
    .filter((order) => role === "admin" || (role === "repartidor" ? order.delivery?.uid === "driver-1" : order.seller?.uid === "seller-1"));
}
function event(state, order, type) {
  const rows = state.events[order.id] || [];
  rows.push({ id: `${type}-${order.revision}`, type, revision: order.revision, createdAt: new Date().toISOString() });
  state.events[order.id] = rows;
}
function getMutable(state, id) { const order = state.orders.find((entry) => entry.id === id); if (!order) throw failure("Pedido inexistente", 404, "ORDER_NOT_FOUND"); return order; }
function ensureOpen(order, revision) {
  if (order.locked || order.cashStatus === "closed") throw failure("El pedido está cerrado", 409, "ORDER_LOCKED");
  if (order.revision !== revision) throw failure("El pedido fue modificado por otro usuario", 409, "REVISION_CONFLICT");
}

export function resetPreviewState() { write(initialState()); }
export const listOrderCatalog = async () => ({ products: copy(products) });
export const getPaymentSettings = async () => ({ settings: copy(read().paymentSettings || defaultPaymentSettings) });
export async function updatePaymentSettings(payload) {
  if (actorRole() !== "admin") throw failure("Acceso administrativo requerido", 403, "FORBIDDEN");
  const state = read(); const current = state.paymentSettings || copy(defaultPaymentSettings);
  if (payload.expectedRevision !== current.revision) throw failure("Revisión obsoleta", 409, "REVISION_CONFLICT");
  for (const id of ["bank_transfer_surcharge", "card"]) current.methods[id].surchargeBasisPoints = payload.methods[id].surchargeBasisPoints;
  current.revision += 1; state.paymentSettings = current; write(state); return { settings: copy(current), duplicate: false };
}
export const listDrivers = async () => ({ drivers: copy(drivers) });
export async function listOrders(deliveryDateKey = DAY) { return { deliveryDateKey, orders: copy(visible(read(), deliveryDateKey)) }; }
export async function createOrder(payload) {
  const state = read(); const items = itemSnapshots(payload.items); const id = `order-${++state.sequence}`;
  const settings = state.paymentSettings || defaultPaymentSettings; const method = settings.methods[payload.paymentMethodId]; if (!method) throw failure("Medio de pago inválido", 422, "INVALID_PAYMENT_METHOD");
  const productSubtotalCents = items.reduce((sum, item) => sum + item.lineTotalCents, 0);
  const surchargeCents = Number((BigInt(productSubtotalCents) * BigInt(method.surchargeBasisPoints) + 5000n) / 10000n);
  const order = { id, revision: 1, deliveryDateKey: payload.deliveryDateKey, customer: { name: payload.customer.name, phoneE164: payload.customer.phone, address: payload.customer.address, notes: payload.customer.notes || null }, items,
    paymentMethod: { ...copy(method), settingsRevision: settings.revision }, productSubtotalCents, surchargeCents, totalAmountCents: productSubtotalCents + surchargeCents, currency: "ARS", seller: { uid: "seller-1", email: "seller@example.test", name: "Vendedora" }, delivery: null,
    fulfillmentStatus: "pending_assignment", cashStatus: "open", locked: false, closureId: null };
  state.orders.push(order); event(state, order, "created"); write(state); return { order: copy(order), duplicate: false };
}
export async function updateOrder(payload) {
  const state = read(); const order = getMutable(state, payload.orderId); ensureOpen(order, payload.expectedRevision);
  if (["delivered", "not_delivered"].includes(order.fulfillmentStatus)) throw failure("El pedido ya tiene resultado", 409, "DELIVERY_RESULT_RECORDED");
  if (payload.paymentMethodId && payload.paymentMethodId !== order.paymentMethod.id) { const settings = state.paymentSettings || defaultPaymentSettings; order.paymentMethod = { ...copy(settings.methods[payload.paymentMethodId]), settingsRevision: settings.revision }; }
  if (payload.items) order.items = itemSnapshots(payload.items);
  order.productSubtotalCents = order.items.reduce((sum, item) => sum + item.lineTotalCents, 0); order.surchargeCents = Number((BigInt(order.productSubtotalCents) * BigInt(order.paymentMethod.surchargeBasisPoints) + 5000n) / 10000n); order.totalAmountCents = order.productSubtotalCents + order.surchargeCents;
  order.deliveryDateKey = payload.deliveryDateKey; order.customer = { name: payload.customer.name, phoneE164: payload.customer.phone, address: payload.customer.address, notes: payload.customer.notes || null };
  order.revision += 1; event(state, order, "updated"); write(state); return { order: copy(order) };
}
export async function assignOrderDriver(orderId, driverUid, expectedRevision) {
  const state = read(); const order = getMutable(state, orderId); ensureOpen(order, expectedRevision);
  order.delivery = copy(drivers.find((driver) => driver.uid === driverUid)); order.fulfillmentStatus = "assigned"; order.revision += 1; event(state, order, "assigned"); write(state); return { order: copy(order) };
}
async function mark(orderId, expectedRevision, fulfillmentStatus) {
  const state = read(); const order = getMutable(state, orderId); ensureOpen(order, expectedRevision);
  if (order.fulfillmentStatus !== "assigned") throw failure("Transición inválida", 409, "INVALID_DELIVERY_TRANSITION");
  order.fulfillmentStatus = fulfillmentStatus; order.revision += 1; event(state, order, "delivery_status_changed"); write(state); return { order: copy(order) };
}
export const markOrderDelivered = (id, revision) => mark(id, revision, "delivered");
export const markOrderNotDelivered = (id, revision) => mark(id, revision, "not_delivered");
export async function getOrder(orderId) { const state = read(); return { order: copy(getMutable(state, orderId)), history: copy(state.events[orderId] || []) }; }
export async function previewCashClose(deliveryDateKey) {
  const state = read(); const orders = state.orders.filter((order) => order.deliveryDateKey === deliveryDateKey); const delivered = orders.filter((order) => order.fulfillmentStatus === "delivered");
  const quantities = new Map(); for (const order of delivered) for (const item of order.items) quantities.set(item.productId, (quantities.get(item.productId) || 0) + item.quantity);
  const productDeductions = [...quantities].map(([id, quantity]) => { const product = products.find((entry) => entry.id === id); const currentStock = state.stock[id]; return { productId: id, name: product.name, sku: product.sku, quantity, exists: true, currentStock, resultingStock: currentStock - quantity, sufficient: currentStock >= quantity, warning: currentStock >= quantity ? null : "INSUFFICIENT_STOCK" }; });
  const deliveredByPaymentMethodCents = { cash: 0, bank_transfer: 0, bank_transfer_surcharge: 0, card: 0 };
  for (const order of delivered) deliveredByPaymentMethodCents[order.paymentMethod?.id || "cash"] += order.totalAmountCents;
  return { preview: { deliveryDateKey, status: state.closures.some((closure) => closure.id === deliveryDateKey) ? "closed" : "open", dayRevision: orders.reduce((sum, order) => sum + order.revision, 0), orderSetHash: "a".repeat(64), orderCount: orders.length,
    deliveredCount: delivered.length, notDeliveredCount: orders.filter((order) => order.fulfillmentStatus === "not_delivered").length,
    unresolvedCount: orders.filter((order) => !["delivered", "not_delivered"].includes(order.fulfillmentStatus)).length,
    deliveredProductSubtotalCents: delivered.reduce((sum, order) => sum + order.productSubtotalCents, 0), deliveredSurchargeCents: delivered.reduce((sum, order) => sum + order.surchargeCents, 0), deliveredTotalCents: delivered.reduce((sum, order) => sum + order.totalAmountCents, 0), deliveredByPaymentMethodCents, productDeductions, warnings: [], operationalLimit: { compatible: true } } };
}
export async function closeCashDay({ deliveryDateKey }) {
  const state = read(); if (state.closures.some((closure) => closure.id === deliveryDateKey)) throw failure("La caja ya fue cerrada", 409, "DAY_ALREADY_CLOSED");
  const orders = state.orders.filter((order) => order.deliveryDateKey === deliveryDateKey); if (orders.some((order) => !["delivered", "not_delivered"].includes(order.fulfillmentStatus))) throw failure("Hay pedidos sin resolver", 409, "UNRESOLVED_ORDERS");
  const delivered = orders.filter((order) => order.fulfillmentStatus === "delivered");
  for (const order of delivered) for (const item of order.items) state.stock[item.productId] -= item.quantity;
  for (const order of delivered) state.sales.push({ orderId: order.id, amountCents: order.totalAmountCents, items: copy(order.items), seller: copy(order.seller), delivery: copy(order.delivery), deliveryDateKey });
  for (const order of orders) { order.locked = true; order.cashStatus = "closed"; order.closureId = deliveryDateKey; order.revision += 1; event(state, order, "cash_closed"); }
  const deliveredByPaymentMethodCents = { cash: 0, bank_transfer: 0, bank_transfer_surcharge: 0, card: 0 };
  for (const order of delivered) deliveredByPaymentMethodCents[order.paymentMethod?.id || "cash"] += order.totalAmountCents;
  const closure = { id: deliveryDateKey, deliveryDateKey, status: "closed", orderCount: orders.length, deliveredCount: delivered.length,
    notDeliveredCount: orders.length - delivered.length, deliveredProductSubtotalCents: delivered.reduce((sum, order) => sum + order.productSubtotalCents, 0), deliveredSurchargeCents: delivered.reduce((sum, order) => sum + order.surchargeCents, 0), deliveredTotalCents: delivered.reduce((sum, order) => sum + order.totalAmountCents, 0), deliveredByPaymentMethodCents };
  state.closures.push(closure); const failAfterCommit = localStorage.getItem("orders-e2e-fail-close-once") === "1"; localStorage.removeItem("orders-e2e-fail-close-once"); write(state);
  if (failAfterCommit) throw new Error("simulated network loss after commit");
  return { closure: copy(closure), duplicate: false };
}
export async function getCashClose(deliveryDateKey) { const closure = read().closures.find((entry) => entry.id === deliveryDateKey); if (!closure) throw failure("Cierre no encontrado", 404, "CLOSURE_NOT_FOUND"); return { closure: copy(closure) }; }
export async function listCashClosures() { return { closures: copy(read().closures) }; }
export function stateForAssertions() { return read(); }
