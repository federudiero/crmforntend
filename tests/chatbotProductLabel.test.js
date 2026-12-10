import test from "node:test";
import assert from "node:assert/strict";
import { chatbotProductOptionLabel } from "../src/lib/chatbotProductLabel.js";

test("mantiene etiquetas cortas y reemplaza recortes ambiguos por abreviaturas", () => {
  assert.equal(chatbotProductOptionLabel({ sku: "LATEX-ECO-20", name: "Látex Económico", presentation: "20 L" }), "Látex Económico 20 L");
  assert.equal(chatbotProductOptionLabel({ sku: "MEM-POLI-20", name: "Membrana Poliuretánica", presentation: "20 L" }), "Mem. Poliuretánica 20 L");
  assert.equal(chatbotProductOptionLabel({ sku: "COMBO-ECO-RODILLO", name: "Combo Látex Eco y rodillo", presentation: "Combo" }), "Eco + rodillo");
  assert.equal(chatbotProductOptionLabel({ sku: "COMBO-ECO-RODILLO-ENDUIDO", name: "Combo Látex Eco, rodillo y enduido", presentation: "Combo" }), "Eco + rodillo + enduido");
});

test("detiene productos largos sin abreviatura inequívoca", () => {
  assert.throws(
    () => chatbotProductOptionLabel({ sku: "OTRO", name: "Producto comercial extremadamente largo", presentation: "Presentación especial" }),
    /etiqueta inequívoca/
  );
});
