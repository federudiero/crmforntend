import { auth } from "../firebase.js";

const CONFIGURED_API_BASE = (import.meta.env.VITE_API_BASE || "").replace(/\/$/, "");
const API_BASE = import.meta.env.DEV ? "" : CONFIGURED_API_BASE;

export async function orderRequest(action, payload = {}) {
  const user = auth.currentUser;
  if (!user) throw new Error("La sesión expiró. Volvé a iniciar sesión.");
  if (!import.meta.env.DEV && !API_BASE) throw new Error("Falta configurar VITE_API_BASE.");
  const token = await user.getIdToken();
  const response = await fetch(`${API_BASE}/api/orderManagement`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ action, ...payload }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data?.ok === false) {
    const error = new Error(data?.error || `Error HTTP ${response.status}`);
    error.status = response.status;
    error.code = data?.code || null;
    throw error;
  }
  return data;
}

export const listOrderCatalog = () => orderRequest("catalog_list");
export const getPaymentSettings = () => orderRequest("payment_settings_get");
export const updatePaymentSettings = (payload) => orderRequest("payment_settings_update", payload);
export const createOrder = (payload) => orderRequest("order_create", payload);
export const getOrder = (orderId) => orderRequest("order_get", { orderId });
export const listOrders = (deliveryDateKey) => orderRequest("order_list", { deliveryDateKey });
export const updateOrder = (payload) => orderRequest("order_update", payload);
export const assignOrderDriver = (orderId, driverUid, expectedRevision) =>
  orderRequest("order_assign_driver", { orderId, driverUid, expectedRevision });
export const markOrderDelivered = (orderId, expectedRevision) =>
  orderRequest("order_mark_delivered", { orderId, expectedRevision });
export const markOrderNotDelivered = (orderId, expectedRevision) =>
  orderRequest("order_mark_not_delivered", { orderId, expectedRevision });
export const listDrivers = () => orderRequest("drivers_list");
export const previewCashClose = (deliveryDateKey) =>
  orderRequest("cash_close_preview", { deliveryDateKey });
export const closeCashDay = (payload) => orderRequest("cash_close_day", payload);
export const getCashClose = (deliveryDateKey) =>
  orderRequest("cash_close_get", { deliveryDateKey });
export const listCashClosures = () => orderRequest("cash_close_list");
