import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import {
  argentinaDayKey,
  cashCloseBlockers,
  cashClosePaymentRows,
  emptyOrderDraft,
  estimateOrderPayment,
  estimatedOrderTotal,
  formatArsCents,
  orderCanChangeDelivery,
  orderCanEdit,
  orderDraftPayload,
  orderIsLocked,
  percentInputToBasisPoints,
  validateOrderDraft,
  whatsappLink,
} from "../src/lib/orders.js";

const products = [
  { id: "paint", name: "Pintura", priceCents: 12_500 },
  { id: "brush", name: "Pincel", priceCents: 1_500 },
];

function validDraft() {
  return {
    deliveryDateKey: "2026-12-02",
    customer: { name: "Cliente", phone: "+54 9 353 4123456", address: "Calle 123", notes: "Portón negro" },
    items: [{ productId: "paint", quantity: 2 }, { productId: "brush", quantity: 3 }],
    paymentMethodId: "card",
  };
}

test("el formulario valida cliente, teléfono, dirección, fecha, catálogo y cantidades", () => {
  assert.deepEqual(validateOrderDraft(validDraft(), products), []);
  const invalid = emptyOrderDraft("");
  invalid.items = [{ productId: "missing", quantity: 0 }, { productId: "missing", quantity: 1.5 }];
  const errors = validateOrderDraft(invalid, products);
  assert.ok(errors.length >= 6);
  assert.ok(errors.some((error) => error.includes("repitas")));
});

test("el payload no acepta vendedor desde el navegador y normaliza cantidades", () => {
  const payload = orderDraftPayload(validDraft());
  assert.equal(payload.seller, undefined);
  assert.equal(payload.items[0].quantity, 2);
  assert.equal(payload.customer.notes, "Portón negro");
  assert.equal(payload.paymentMethodId, "card");
  assert.equal(payload.totalAmountCents, undefined);
});

test("estima recargos en puntos básicos sin enviar porcentajes ni totales al backend", () => {
  const methods = { card: { id: "card", label: "Tarjeta", surchargeBasisPoints: 1000 } };
  assert.deepEqual(estimateOrderPayment(validDraft(), products, methods), {
    productSubtotalCents: 29_500,
    surchargeCents: 2_950,
    totalAmountCents: 32_450,
    method: methods.card,
  });
  assert.equal(percentInputToBasisPoints("10"), 1000);
  assert.equal(percentInputToBasisPoints("10,25"), 1025);
  assert.equal(percentInputToBasisPoints("100.01"), null);
});

test("los subtotales son sólo una referencia visual en centavos", () => {
  assert.equal(estimatedOrderTotal(validDraft(), products), 29_500);
  assert.match(formatArsCents(29_500), /295/);
});

test("interpreta bloqueo y transiciones disponibles", () => {
  const assigned = { fulfillmentStatus: "assigned", cashStatus: "open", locked: false };
  assert.equal(orderCanEdit(assigned), true);
  assert.equal(orderCanChangeDelivery(assigned), true);
  assert.equal(orderIsLocked({ ...assigned, cashStatus: "closed" }), true);
  assert.equal(orderCanEdit({ ...assigned, fulfillmentStatus: "delivered" }), false);
  assert.equal(orderCanChangeDelivery({ ...assigned, locked: true }), false);
});

test("el enlace de WhatsApp usa wa.me y sólo dígitos", () => {
  assert.equal(whatsappLink("+54 9 (353) 412-3456"), "https://wa.me/5493534123456");
  assert.equal(whatsappLink("123"), null);
});

test("la fecha operativa se resuelve en Argentina", () => {
  assert.equal(argentinaDayKey(new Date("2026-12-02T02:30:00.000Z")), "2026-12-01");
});

test("el cierre sólo se habilita con preview íntegro", () => {
  const preview = { status: "open", orderCount: 2, unresolvedCount: 0, operationalLimit: { compatible: true }, productDeductions: [{ exists: true, sufficient: true, currentStock: 10 }] };
  assert.deepEqual(cashCloseBlockers(preview), []);
  assert.deepEqual(cashCloseBlockers({ ...preview, unresolvedCount: 1 }), ["UNRESOLVED_ORDERS"]);
  assert.deepEqual(cashCloseBlockers({ ...preview, productDeductions: [{ exists: true, sufficient: false, currentStock: 0 }] }), ["INVENTORY_CONFLICT"]);
  assert.ok(cashCloseBlockers({ ...preview, status: "closed" }).includes("DAY_ALREADY_CLOSED"));
});

test("el cierre presenta los cuatro medios y no atribuye cierres legados sin evidencia", () => {
  const current = cashClosePaymentRows({ deliveredTotalCents: 630_000, deliveredByPaymentMethodCents: {
    cash: 150_000, bank_transfer: 150_000, bank_transfer_surcharge: 165_000, card: 165_000,
  } });
  assert.deepEqual(Object.fromEntries(current.map((row) => [row.id, row.amountCents])), {
    cash: 150_000, bank_transfer: 150_000, bank_transfer_surcharge: 165_000, card: 165_000,
  });
  assert.deepEqual(Object.fromEntries(cashClosePaymentRows({ deliveredTotalCents: 75_000 }).map((row) => [row.id, row.amountCents])), {
    cash: null, bank_transfer: null, bank_transfer_surcharge: null, card: null,
  });
});

test("el módulo consume exclusivamente orderManagement y no importa Firestore", async () => {
  const service = await readFile(new URL("../src/services/orderManagement.js", import.meta.url), "utf8");
  assert.match(service, /\/api\/orderManagement/);
  assert.match(service, /Authorization: `Bearer \$\{token\}`/);
  assert.doesNotMatch(service, /firebase\/firestore/);
  for (const file of await readdir(new URL("../src/components/orders/", import.meta.url))) {
    if (!file.endsWith(".jsx")) continue;
    const source = await readFile(new URL(`../src/components/orders/${file}`, import.meta.url), "utf8");
    assert.doesNotMatch(source, /firebase\/firestore/, `${file} no debe escribir Firestore directamente`);
  }
});

test("la navegación separa admin, vendedor y repartidor", async () => {
  const home = await readFile(new URL("../src/pages/home.jsx", import.meta.url), "utf8");
  const admin = await readFile(new URL("../src/components/AdminPanel.jsx", import.meta.url), "utf8");
  const seller = await readFile(new URL("../src/components/orders/SellerWorkspace.jsx", import.meta.url), "utf8");
  assert.match(home, /getIdTokenResult\(true\)/);
  assert.match(home, /role === "repartidor"/);
  assert.match(home, /<DriverOrdersWorkspace/);
  assert.match(admin, /Gestión de pedidos/);
  assert.match(admin, /Cierre de caja/);
  assert.match(seller, /Mis pedidos/);
});

test("entrega, asignación y cierre envían revisión e idempotencia al backend", async () => {
  const service = await readFile(new URL("../src/services/orderManagement.js", import.meta.url), "utf8");
  const close = await readFile(new URL("../src/components/orders/CashClosePanel.jsx", import.meta.url), "utf8");
  assert.match(service, /order_mark_delivered/);
  assert.match(service, /order_mark_not_delivered/);
  assert.match(service, /expectedRevision/);
  assert.match(close, /expectedDayRevision: preview\.dayRevision/);
  assert.match(close, /expectedOrderSetHash: preview\.orderSetHash/);
  assert.match(close, /No se reintentará automáticamente/);
});

test("el dashboard consume metrics.orders sin alterar las métricas comerciales", async () => {
  const dashboard = await readFile(new URL("../src/components/admin/ExecutiveDashboard.jsx", import.meta.url), "utf8");
  const statistics = await readFile(new URL("../src/components/orders/OrderStatisticsPanel.jsx", import.meta.url), "utf8");
  assert.match(dashboard, /<OrderStatisticsPanel orders=\{metrics\.orders\}/);
  assert.match(dashboard, /metrics\.sold/);
  assert.match(statistics, /No modifica la conversión comercial/);
  assert.match(statistics, /breakdowns\.byProduct/);
});
