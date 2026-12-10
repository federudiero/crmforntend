import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  page.on("dialog", (dialog) => dialog.accept());
  page.on("console", (message) => {
    if (message.type() === "error") console.error(`[browser console] ${message.text()}`);
  });
  page.on("pageerror", (error) => console.error(`[browser pageerror] ${error.message}`));
  await page.goto("/");
  await expect(page.getByTestId("chatbot-management")).toBeVisible();
  await expect(page.getByText("Calificación comercial", { exact: true }).first()).toBeVisible();
});

test("editor, simulador, publicación, restauración, duplicación y borrado", async ({ page }, testInfo) => {
  await expect(page.getByText("Piloto bloqueado por defecto:")).toBeVisible();

  const name = page.getByLabel("Nombre");
  await name.fill("Calificación comercial actualizada");
  await page.getByRole("button", { name: "Agregar pregunta" }).click();
  await page.getByLabel("Pregunta").last().fill("¿En qué localidad estás?");
  await expect(page.getByRole("heading", { name: "¿En qué localidad estás?" })).toBeVisible();
  await page.getByRole("button", { name: "Validar" }).click();
  await expect(page.getByText("Flujo válido")).toBeVisible();
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page.getByText("Borrador actualizado.")).toBeVisible();

  await page.getByRole("tab", { name: "Probar asistente" }).click();
  await expect(page.getByText(/Modo simulación — no envía mensajes reales/i)).toBeVisible();
  await page.getByRole("button", { name: "Iniciar simulación", exact: true }).click();
  await expect(page.getByText("¿Qué solución te interesa?").last()).toBeVisible();
  await page.getByRole("button", { name: "CRM", exact: true }).click();
  await expect(page.getByText("¿Cuál es tu presupuesto aproximado?").last()).toBeVisible();
  await page.getByRole("button", { name: "Hablar con un vendedor" }).click();
  await expect(page.getByText("CUSTOMER_REQUESTED_HUMAN")).toBeVisible();

  await page.getByRole("tab", { name: "Configurar" }).click();
  await page.getByRole("button", { name: "Publicar", exact: true }).click();
  await expect(page.getByText(/Versión 1 publicada/)).toBeVisible();
  await page.getByRole("tab", { name: "Versiones" }).click();
  await expect(page.getByText("runtime false")).toBeVisible();
  await page.getByRole("button", { name: "Restaurar borrador" }).click();
  await expect(page.getByText(/Versión 1 restaurada/)).toBeVisible();
  await page.getByRole("tab", { name: "Configurar" }).click();
  await page.getByRole("button", { name: "Duplicar", exact: true }).click();
  await expect(page.getByText(/copia/).first()).toBeVisible();
  await page.getByRole("button", { name: "Eliminar", exact: true }).click();
  await expect(page.getByText("Flujo eliminado lógicamente.")).toBeVisible();

  await page.getByRole("button", { name: "Nuevo flujo" }).click();
  await page.getByLabel("Nombre").fill("Nuevo flujo visual");
  await page.getByLabel("Pregunta").fill("¿Cómo podemos ayudarte?");
  await page.getByRole("button", { name: "Crear borrador" }).click();
  await expect(page.getByText("Flujo creado como borrador.")).toBeVisible();

  await page.screenshot({ path: `test-artifacts/chatbot/${testInfo.project.name}.png`, fullPage: true });
});

test("muestra validaciones del backend y conserva cambios ante HTTP 409", async ({ page }) => {
  const name = page.getByLabel("Nombre");
  await name.fill("");
  await page.getByRole("button", { name: "Validar" }).click();
  await expect(page.getByText("El nombre del flujo es obligatorio.")).toBeVisible();

  await name.fill("Calificación [conflicto]");
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page.getByText(/Tus cambios locales no se sobrescribieron/)).toBeVisible();
  await expect(name).toHaveValue("Calificación [conflicto]");
  await expect(page.getByRole("button", { name: "Descartar cambios y recargar" })).toBeVisible();
});

test("configura el piloto sin poder habilitar el runtime desde el frontend", async ({ page }) => {
  await expect(page.getByTestId("chatbot-runtime-config")).toBeVisible();
  await page.getByLabel("Flujo publicado").selectOption("flujo_publicado");
  await page.getByLabel("Vendedor responsable").selectOption("seller-demo");
  await page.getByText("Solicitar activación").click();
  await page.getByRole("button", { name: /Guardar con revisión/ }).click();
  await expect(page.getByText(/continúa bloqueada por los controles del backend/)).toBeVisible();
  await expect(page.getByTestId("chatbot-runtime-config").getByText("bloqueado", { exact: true })).toBeVisible();
});

test("cambiar de asistente reinicia y aísla la conversación simulada", async ({ page }) => {
  await page.getByRole("tab", { name: "Probar asistente" }).click();
  await page.getByRole("button", { name: "Iniciar simulación", exact: true }).click();
  await expect(page.getByText("¿Qué solución te interesa?").last()).toBeVisible();

  await page.getByRole("button", { name: /Asistente secundario/ }).click();
  await expect(page.getByRole("button", { name: "Iniciar simulación", exact: true })).toBeVisible();
  await expect(page.getByText("¿Qué solución te interesa?")).toHaveCount(0);
  await page.getByRole("button", { name: "Iniciar simulación", exact: true }).click();
  await expect(page.getByText("¿Qué consulta secundaria querés realizar?").last()).toBeVisible();
  await expect(page.getByText("Hola desde el asistente secundario.").last()).toBeVisible();
});
