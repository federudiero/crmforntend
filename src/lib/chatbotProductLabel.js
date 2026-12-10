function foldedTokens(value) {
  return new Set(String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean));
}

export function chatbotProductOptionLabel(product) {
  const full = `${product?.name || product?.sku || "Producto"} ${product?.presentation || ""}`.replace(/\s+/g, " ").trim();
  if (full.length <= 24) return full;
  const tokens = foldedTokens(product?.name);
  let label = "";
  if (tokens.has("combo")) {
    if (tokens.has("eco") && tokens.has("sellador")) label = "Eco completo";
    else if (tokens.has("eco") && tokens.has("enduido")) label = "Eco + rodillo + enduido";
    else if (tokens.has("eco")) label = "Eco + rodillo";
    else if (tokens.has("premium")) label = "Premium + kit";
    else if (tokens.has("lavable")) label = "Lavable + kit";
    else if (tokens.has("superior")) label = "Superior + kit";
    else if (tokens.has("poliuretanica")) label = "Mem. poli + kit";
    else if (tokens.has("liquida")) label = "Mem. líquida + kit";
    else if (tokens.has("pasta")) label = "Mem. pasta + kit";
    else if (tokens.has("caucho")) label = "Mem. caucho + rodillo";
  } else if (tokens.has("membrana") && tokens.has("poliuretanica")) {
    label = `Mem. Poliuretánica ${product?.presentation || ""}`.trim();
  }
  if (!label || label.length > 24) {
    throw new Error(`No hay una etiqueta inequívoca de hasta 24 caracteres para ${product?.sku || full}.`);
  }
  return label;
}
