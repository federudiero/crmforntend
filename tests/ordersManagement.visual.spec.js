import { test, expect } from "@playwright/test";

const DAY = "2026-12-02";
async function selectDate(page) { await page.locator('input[type="date"]').first().fill(DAY); }
async function createOrder(page, name, product, quantity, extraItem = null, paymentMethodId = "cash") {
  await page.getByRole("button", { name: "Crear pedido" }).click();
  const form = page.getByTestId("order-form");
  await form.getByLabel("Cliente").fill(name);
  await form.getByLabel("Teléfono").fill("+5493534123456");
  await form.getByLabel("Dirección manual").fill("Calle segura 123");
  await form.getByLabel("Fecha de entrega").fill(DAY);
  await form.getByLabel("Producto 1", { exact: true }).selectOption(product);
  await form.getByLabel("Cantidad 1", { exact: true }).fill(String(quantity));
  if (extraItem) {
    await form.getByRole("button", { name: "Agregar" }).click();
    await form.getByLabel("Producto 2", { exact: true }).selectOption(extraItem.productId);
    await form.getByLabel("Cantidad 2", { exact: true }).fill(String(extraItem.quantity));
  }
  await form.getByLabel("Medio de pago").selectOption(paymentMethodId);
  await form.getByRole("button", { name: "Crear pedido", exact: true }).click();
  await expect(page.getByText("Pedido creado correctamente.")).toBeVisible();
}

test("recorrido integral aislado: vendedor, admin, repartidor, caja y estadísticas", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "mobile", "El recorrido completo se ejecuta una vez en escritorio");
  await page.goto("/?view=seller&reset=1"); await selectDate(page);
  await createOrder(page, "Cliente entregado", "paint", 2, { productId: "brush", quantity: 1 }, "card");
  await createOrder(page, "Cliente no entregado", "brush", 3);
  await expect(page.getByTestId("order-card")).toHaveCount(2);

  await page.goto("/?view=admin"); await selectDate(page);
  const cards = page.getByTestId("order-card"); await expect(cards).toHaveCount(2);
  for (let index = 0; index < 2; index += 1) await cards.nth(index).getByRole("combobox").selectOption("driver-1");

  await page.goto("/?view=driver"); await selectDate(page);
  await expect(page.getByTestId("order-card")).toHaveCount(2);
  await page.getByTestId("order-card").filter({ hasText: "Cliente entregado" }).getByRole("button", { name: "Entregado", exact: true }).click();
  await page.getByTestId("order-card").filter({ hasText: "Cliente no entregado" }).getByRole("button", { name: "No entregado", exact: true }).click();

  const before = await page.evaluate(() => window.__ordersPreviewState());
  expect(before.stock).toEqual({ paint: 20, brush: 40 });
  expect(before.sales).toHaveLength(0);

  await page.goto("/?view=cash"); await selectDate(page); await page.getByRole("button", { name: "Preparar cierre" }).click();
  await expect(page.getByText("Vista previa · 2026-12-02")).toBeVisible();
  await expect(page.getByText("$ 2.766,50").first()).toBeVisible();
  await expect(page.getByText("Cobros por medio de pago")).toBeVisible();
  await expect(page.getByText("Tarjeta", { exact: true })).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Confirmar cierre definitivo" }).click();
  await expect(page.getByText("Caja cerrada y bloqueada")).toBeVisible();
  const after = await page.evaluate(() => window.__ordersPreviewState());
  expect(after.stock).toEqual({ paint: 18, brush: 39 });
  expect(after.sales).toHaveLength(1);
  expect(after.orders.every((order) => order.locked && order.cashStatus === "closed")).toBeTruthy();

  await page.goto("/?view=admin"); await selectDate(page);
  await expect(page.getByText("Caja cerrada", { exact: true })).toHaveCount(2);
  await expect(page.getByRole("button", { name: "Editar" })).toHaveCount(0);
  await page.goto("/?view=stats");
  await expect(page.getByTestId("order-statistics")).toContainText("$ 2.766,50");
});

test("un resultado de red incierto no repite el cierre y permite verificarlo", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "mobile", "Caso transaccional ejecutado una vez");
  await page.goto("/?view=seller&reset=1"); await selectDate(page); await createOrder(page, "Cliente", "paint", 1);
  await page.goto("/?view=admin"); await selectDate(page); await page.getByTestId("order-card").getByRole("combobox").selectOption("driver-1");
  await page.goto("/?view=driver"); await selectDate(page); await page.getByRole("button", { name: "Entregado", exact: true }).click();
  await page.evaluate(() => localStorage.setItem("orders-e2e-fail-close-once", "1"));
  await page.goto("/?view=cash"); await selectDate(page); await page.getByRole("button", { name: "Preparar cierre" }).click();
  page.once("dialog", (dialog) => dialog.accept()); await page.getByRole("button", { name: "Confirmar cierre definitivo" }).click();
  await expect(page.getByText(/No se reintentará automáticamente/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Confirmar cierre definitivo" })).toBeDisabled();
  await page.getByRole("button", { name: "Verificar estado real" }).click();
  await expect(page.getByText("Caja cerrada y bloqueada")).toBeVisible();
  const state = await page.evaluate(() => window.__ordersPreviewState());
  expect(state.closures).toHaveLength(1); expect(state.sales).toHaveLength(1);
});

test("la vista del repartidor permanece usable en móvil", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "Validación móvil");
  await page.goto("/?view=driver&reset=1");
  await expect(page.getByTestId("driver-orders")).toBeVisible();
  await expect(page.getByText("Mis entregas")).toBeVisible();
  await expect(page.locator("body")).not.toHaveCSS("overflow-x", "scroll");
});

test("el administrador modifica recargos sin habilitar controles para valores fijos", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "mobile", "Configuración administrativa validada una vez en escritorio");
  await page.goto("/?view=payments&reset=1");
  const card = page.getByLabel("Porcentaje Tarjeta");
  await expect(card).toHaveValue("10");
  await expect(page.getByLabel("Porcentaje Efectivo")).toBeDisabled();
  await card.fill("12,5");
  await page.getByRole("button", { name: "Guardar porcentajes" }).click();
  await expect(page.getByText(/Porcentajes actualizados/)).toBeVisible();
  await expect(card).toHaveValue("12,5");
  const state = await page.evaluate(() => window.__ordersPreviewState());
  expect(state.paymentSettings.methods.card.surchargeBasisPoints).toBe(1250);
  expect(state.paymentSettings.revision).toBe(1);
});
