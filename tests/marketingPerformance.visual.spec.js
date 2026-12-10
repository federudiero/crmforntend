import { expect, test } from "@playwright/test";

test("muestra el estado de carga", async ({ page }) => {
  await page.goto("/?scenario=loading");
  await expect(page.getByTestId("marketing-performance").locator(".loading-spinner")).toBeVisible();
});

test("muestra error reintentable sanitizado", async ({ page }) => {
  await page.goto("/?scenario=error");
  await expect(page.getByText(/Meta no respondió en la simulación/)).toBeVisible();
  await expect(page.getByText(/RATE_LIMIT_OR_TEMPORARY.*reintentable/)).toBeVisible();
});

test("sin credenciales conserva métricas CRM y no inventa inversión ni ROAS", async ({ page }) => {
  await page.goto("/?scenario=missing");
  await expect(page.getByText(/Integración lista pero sin conexión/)).toBeVisible();
  await expect(page.getByText("Leads únicos")).toBeVisible();
  await expect(page.getByText("10", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("ROAS de cohorte")).toBeVisible();
  await expect(page.getByText("No disponible", { exact: true }).first()).toBeVisible();
});

test("renderiza inversión, contactos, ventas, costo por venta, facturación y ROAS simulados", async ({ page }) => {
  await page.goto("/?scenario=success");
  await expect(page.getByRole("option", { name: /Nueva EPICO Pinturas/ })).toHaveCount(1);
  await expect(page.getByText("Inversión Meta", { exact: true })).toBeVisible();
  await expect(page.getByText("Facturación confirmada", { exact: true })).toBeVisible();
  await expect(page.getByRole("paragraph").filter({ hasText: /^Costo por venta$/ })).toBeVisible();
  await expect(page.getByText("ROAS de cohorte", { exact: true })).toBeVisible();
  await expect(page.getByText("5×", { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/2 vendidos \/ 4 calificados/)).toBeVisible();
  await page.getByRole("button", { name: "Ver contactos" }).click();
  await expect(page.getByText("Contacto simulado")).toBeVisible();
});

test("aplica filtros de cuenta, campaña y anuncio al pedido simulado", async ({ page }) => {
  await page.goto("/?scenario=success");
  const filters = page.getByTestId("marketing-performance").locator("select");
  await filters.nth(0).selectOption("1081795644599968");
  await filters.nth(1).selectOption("200");
  await filters.nth(2).selectOption("300");
  await expect.poll(() => page.evaluate(() => window.__marketingCalls.at(-1))).toMatchObject({
    adAccountId: "1081795644599968",
    campaignId: "200",
    adId: "300",
  });
});
