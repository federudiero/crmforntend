import React from "react";
import ReactDOM from "react-dom/client";
import "../../src/index.css";
import OrdersWorkspace from "../../src/components/orders/OrdersWorkspace.jsx";
import DriverOrdersWorkspace from "../../src/components/orders/DriverOrdersWorkspace.jsx";
import CashClosePanel from "../../src/components/orders/CashClosePanel.jsx";
import OrderStatisticsPanel from "../../src/components/orders/OrderStatisticsPanel.jsx";
import PaymentSettingsPanel from "../../src/components/orders/PaymentSettingsPanel.jsx";
import { resetPreviewState, stateForAssertions } from "./previewApi.js";

const params = new URLSearchParams(location.search);
const view = params.get("view") || "seller";
if (params.get("reset") === "1") resetPreviewState();
window.__ORDER_TEST_ROLE__ = view === "driver" ? "repartidor" : ["admin", "cash", "payments"].includes(view) ? "admin" : "seller";
window.__ordersPreviewState = stateForAssertions;

function statistics() {
  const state = stateForAssertions(); const sales = state.sales; const delivered = sales.length; const closed = state.orders.filter((order) => order.cashStatus === "closed");
  return { sales: { closedDeliveredCount: delivered, grossAmountCents: sales.reduce((sum, sale) => sum + sale.amountCents, 0), units: sales.flatMap((sale) => sale.items).reduce((sum, item) => sum + item.quantity, 0), averageTicketCents: delivered ? Math.round(sales.reduce((sum, sale) => sum + sale.amountCents, 0) / delivered) : 0 },
    operations: { closedOrderCount: closed.length, notDeliveredCount: closed.filter((order) => order.fulfillmentStatus === "not_delivered").length, cashClosuresCount: state.closures.length, deliveryRatePercent: closed.length ? delivered / closed.length * 100 : 0 }, breakdowns: { bySeller: [], byDriver: [], byProduct: [], byDay: [] } };
}

const content = view === "driver" ? <DriverOrdersWorkspace />
  : view === "cash" ? <CashClosePanel />
    : view === "payments" ? <div className="min-h-screen bg-base-200 p-4"><PaymentSettingsPanel /></div>
    : view === "stats" ? <OrderStatisticsPanel orders={statistics()} />
      : <div className="min-h-screen bg-base-200 p-4"><OrdersWorkspace admin={view === "admin"} title={view === "admin" ? "Pedidos" : "Mis pedidos"} /></div>;
ReactDOM.createRoot(document.getElementById("root")).render(<React.StrictMode>{content}</React.StrictMode>);
