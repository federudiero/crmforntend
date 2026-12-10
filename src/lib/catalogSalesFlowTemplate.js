/**
 * Flujo administrativo basado en SKU reales. El cálculo del importe es SOLO backend.
 * Los productos/variantes se copian como opciones para el recorrido publicado;
 * en cada confirmación el backend vuelve a validar catálogo y revisión.
 */
import { createEmptyChatbotFlow } from "./chatbotEditor.js";
import { chatbotProductOptionLabel } from "./chatbotProductLabel.js";

function question(id, key, prompt, type, { options = [], next = null, validation = {} } = {}) {
  return { id, key, prompt, type, required: true, invalidMessage: null,
    options, branches: [], validation, nextQuestionId: next };
}
function options(values) {
  return values.map((entry, index) => ({
    id: `choice_${index + 1}`,
    value: entry.value,
    label: entry.label,
    nextQuestionId: entry.next || null,
  }));
}
export function createCatalogSalesFlowTemplate(catalog, phoneId) {
  if (!catalog || !catalog.id || !/^\d{8,25}$/.test(String(phoneId || ""))) throw new Error("Seleccioná un número empresarial y un catálogo válido.");
  const rows = (catalog.products || []).filter((item) => item.active !== false &&
    typeof item.sku === "string" && /^[a-zA-Z0-9._-]{1,80}$/.test(item.sku) &&
    Number.isSafeInteger(item.price) && item.price > 0);
  if (!rows.length || rows.length > 150) throw new Error("El catálogo debe contener entre 1 y 150 productos habilitados con precio positivo.");
  const groups = [];
  for (let i = 0; i < rows.length; i += 10) groups.push(rows.slice(i, i + 10));
  const questions = [];
  const quoteItems = [];
  for (let line = 1; line <= 3; line++) {
    const groupId = (index) => `catalog_${line}_group_${index + 1}`;
    const rangeLabel = (index) => `Productos ${index * 10 + 1}-${Math.min((index + 1) * 10, rows.length)}`;
    const chooseGroupId = `catalog_${line}_groups`;
    const choosePageId = `catalog_${line}_pages`;
    let start = groupId(0);
    if (groups.length > 1) {
      if (groups.length <= 10) {
        start = chooseGroupId;
        questions.push(question(start, `catalog_${line}_group_selection`, "Elegí un grupo de productos.", "list", {
          options: options(groups.map((_, i) => ({ value: `group_${i+1}`, label: rangeLabel(i), next: groupId(i) }))),
        }));
      } else {
        start = choosePageId;
        const pages = Math.ceil(groups.length / 10);
        questions.push(question(start, `catalog_${line}_page_selection`, "Elegí una sección del catálogo.", "buttons", {
          options: options(Array.from({ length: pages }, (_, i) => ({ value: `page_${i+1}`, label: `Sección ${i+1}`, next: `catalog_${line}_page_${i+1}` }))),
        }));
        for (let p = 0; p < pages; p++) {
          const indices = groups.map((_, i) => i).slice(p * 10, (p + 1) * 10);
          questions.push(question(`catalog_${line}_page_${p+1}`, `catalog_${line}_page_${p+1}_group`, "Elegí un grupo de productos.", "list", {
            options: options(indices.map((i) => ({ value: `group_${i+1}`, label: rangeLabel(i), next: groupId(i) }))),
          }));
        }
      }
    }
    const quantityId = `catalog_${line}_quantity`;
    const nextId = line < 3 ? `catalog_${line}_more` : "catalog_delivery";
    const skuAnswerKeys = groups.map((_, i) => `producto_${line}_sku_${i + 1}`);
    groups.forEach((group, i) => questions.push(question(groupId(i), skuAnswerKeys[i], `Producto ${line}: elegí un producto y su presentación.`, "list", {
      options: options(group.map((product) => ({ value: product.sku, label: chatbotProductOptionLabel(product), next: quantityId }))),
    })));
    questions.push(question(quantityId, `cantidad_${line}`, `¿Cuántas unidades del producto ${line} necesitás?`, "number", {
      next: nextId, validation: { min: 1, max: 10000 },
    }));
    quoteItems.push({ skuAnswerKeys, quantityAnswerKey: `cantidad_${line}` });
    if (line < 3) {
      // El destino se completa después de generar los grupos del siguiente producto.
      questions.push(question(nextId, `agregar_producto_${line}`, "¿Querés agregar otro producto al pedido?", "buttons", {
        options: options([
          { value: "si", label: "Agregar producto", next: `catalog_${line+1}_entry` },
          { value: "no", label: "Continuar", next: "catalog_delivery" },
        ]),
      }));
    }
    if (line === 1) questions.unshift(question("catalog_start", "catalog_start_choice", "¿Comenzamos con el primer producto?", "buttons", {
      options: options([{ value: "empezar", label: "Elegir producto", next: start }]),
    }));
    if (line > 1) questions.push(question(`catalog_${line}_entry`, `catalog_${line}_entry_choice`, `Vamos a agregar el producto ${line}.`, "buttons", {
      options: options([{ value: "continuar", label: "Ver productos", next: start }]),
    }));
  }
  questions.push(
    question("catalog_delivery", "tipo_entrega", "¿Cómo querés recibir el pedido?", "buttons", { options: options([
      { value: "domicilio", label: "Envío a domicilio", next: "catalog_address" },
      { value: "retiro", label: "Retiro", next: "catalog_customer" },
    ]) }),
    question("catalog_address", "direccion", "Indicanos localidad, provincia, calle, número y referencias para la entrega.", "text", { next: "catalog_customer", validation: { minLength: 8, maxLength: 240 } }),
    question("catalog_customer", "nombre_cliente", "¿A nombre de quién registramos la solicitud?", "text", { next: "catalog_phone", validation: { minLength: 2, maxLength: 120 } }),
    question("catalog_phone", "telefono_cliente", "¿Qué teléfono de contacto podemos utilizar?", "contact", { next: "catalog_notes" }),
    question("catalog_notes", "observaciones", "¿Querés aclarar algún detalle? Si no, escribí 'ninguno'.", "text", { validation: { minLength: 2, maxLength: 200 } }),
  );
  const base = createEmptyChatbotFlow();
  return {
    ...base,
    name: `Ventas catálogo - ${catalog.name}`.slice(0, 160),
    description: `Plantilla de carrito de hasta 3 productos. Catálogo ${catalog.name}, revisión ${catalog.revision}. Subtotal estimado; stock y envío sin verificar.`,
    welcomeMessage: `¡Hola! Te ayudo a preparar tu pedido. Elegí productos del catálogo de ${catalog.name}. Si necesitás hablar con alguien, escribí 'asesor'.`.slice(0, 1000),
    closingMessage: "Gracias por confirmar los datos. Registramos tu solicitud y un vendedor verificará stock, envío y condiciones antes de concretar la venta.",
    startQuestionId: "catalog_start",
    questions,
    maxAttempts: 3,
    catalogQuote: { enabled: true, items: quoteItems },
    confirmation: { enabled: true, prompt: "Revisá tu solicitud y el subtotal estimado. ¿Confirmás los datos para que un vendedor coordine?", confirmLabel: "Confirmar datos", editLabel: "Modificar datos" },
    transfer: { onComplete: true, humanKeywords: ["asesor", "vendedor", "humano", "persona", "hablar con alguien"], message: "Tu consulta pasó al equipo comercial para continuar la coordinación." },
  };
}
