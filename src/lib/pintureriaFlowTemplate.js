/**
 * Plantilla editable de captación comercial para pinturería.
 * No consulta ni supone precios, rendimientos, stock o medios de pago.
 * Las preguntas condicionales usan destinos explícitos del motor existente.
 */
import { createEmptyChatbotFlow } from "./chatbotEditor.js";

function option(key, value, label, nextQuestionId) {
  return { id: `option_${key}`, label, value, nextQuestionId: nextQuestionId || null };
}
function question(id, prompt, type, { options = [], next = null, required = true, validation = {} } = {}) {
  return {
    id: `question_${id}`,
    key: `respuesta_${id}`,
    prompt,
    type,
    required,
    invalidMessage: null,
    options,
    validation,
    branches: [],
    nextQuestionId: next ? `question_${next}` : null,
  };
}
function link(id) { return id ? `question_${id}` : null; }
function choice(id, prompt, type, entries, next = null) {
  return question(id, prompt, type, {
    options: entries.map(([value, label, target]) => option(`${id}_${value}`, value, label, link(target))),
    next,
  });
}

export function createPintureriaFlowTemplate() {
  const questions = [
    choice("necesidad", "¿Qué necesitás comprar o resolver?", "buttons", [
      ["pintura", "Comprar pintura", "pintura_inicio"],
      ["impermeabilizar", "Impermeabilizar", "imper_inicio"],
      ["otros", "Otros productos", "otros_categoria"],
    ]),
    choice("pintura_inicio", "¿Ya sabés qué pintura necesitás o querés que te ayudemos a elegir?", "buttons", [
      ["conozco", "Ya sé cuál quiero", "pintura_producto"],
      ["orientacion", "Necesito orientación", "pintura_uso"],
    ]),
    choice("pintura_uso", "¿La pintura es para interior o exterior?", "buttons", [
      ["interior", "Interior"], ["exterior", "Exterior"], ["otro", "Otro uso"],
    ], "pintura_superficie"),
    choice("pintura_superficie", "¿Qué superficie vas a pintar?", "list", [
      ["pared", "Paredes"], ["cielorraso", "Cielorrasos"], ["madera", "Madera"],
      ["metal", "Metal"], ["piso", "Pisos"], ["otra", "Otra superficie"],
    ], "pintura_estado"),
    choice("pintura_estado", "¿Cómo está actualmente la superficie?", "buttons", [
      ["nueva", "Nueva"], ["pintada", "Ya pintada"], ["reparar", "Necesita reparar"],
    ], "pintura_metros"),
    question("pintura_metros", "¿Cuántos metros cuadrados necesitás cubrir aproximadamente? (Escribí solo el número)", "number", { validation: { min: 1, max: 100000 }, next: "pintura_color" }),
    choice("pintura_color", "¿Qué color buscás?", "buttons", [
      ["blanco", "Blanco"], ["color", "Color"], ["indefinido", "A definir"],
    ], "pintura_referencia"),
    question("pintura_referencia", "¿Tenés alguna marca, línea o producto en mente? Si no, escribí 'necesito recomendación'.", "text", { validation: { minLength: 2, maxLength: 180 }, next: "producto_cantidad" }),
    question("pintura_producto", "Decime el nombre o la referencia de la pintura que querés (si conocés la presentación, incluila).", "text", { validation: { minLength: 2, maxLength: 180 }, next: "producto_cantidad" }),

    choice("imper_inicio", "¿Ya elegiste el impermeabilizante o necesitás orientación?", "buttons", [
      ["conozco", "Ya sé cuál quiero", "imper_producto"],
      ["orientacion", "Necesito orientación", "imper_superficie"],
    ]),
    choice("imper_superficie", "¿Dónde necesitás impermeabilizar?", "list", [
      ["techo", "Techo"], ["terraza", "Terraza"], ["pared", "Pared"],
      ["medianera", "Medianera"], ["otra", "Otra superficie"],
    ], "imper_problema"),
    choice("imper_problema", "¿Qué problema querés resolver?", "buttons", [
      ["filtracion", "Filtraciones"], ["humedad", "Humedad"], ["prevencion", "Prevenir"],
    ], "imper_material"),
    question("imper_material", "¿De qué material es la superficie? (Ej.: chapa, losa, revoque)", "text", { validation: { minLength: 2, maxLength: 120 }, next: "imper_metros" }),
    question("imper_metros", "¿Cuántos metros cuadrados tiene aproximadamente? (Escribí solo el número)", "number", { validation: { min: 1, max: 100000 }, next: "imper_referencia" }),
    question("imper_referencia", "¿Tenés un impermeabilizante específico en mente? Si no, escribí 'necesito recomendación'.", "text", { validation: { minLength: 2, maxLength: 180 }, next: "producto_cantidad" }),
    question("imper_producto", "¿Qué producto impermeabilizante y presentación necesitás?", "text", { validation: { minLength: 2, maxLength: 180 }, next: "producto_cantidad" }),

    choice("otros_categoria", "¿Qué clase de producto buscás?", "list", [
      ["enduido", "Enduido"], ["fijador", "Fijador"], ["entonador", "Entonador"],
      ["accesorios", "Accesorios"], ["otro", "Otro producto"],
    ], "otros_producto"),
    question("otros_producto", "Contame qué producto, marca o presentación necesitás.", "text", { validation: { minLength: 2, maxLength: 180 }, next: "producto_cantidad" }),

    question("producto_cantidad", "¿Qué cantidad necesitás? Indicá unidades y presentación si la conocés (por ejemplo, 2 tachos de 20 L).", "text", { validation: { minLength: 2, maxLength: 160 }, next: "producto_extra" }),
    question("producto_extra", "¿Querés agregar otro producto o aclarar algún detalle? Si no, escribí 'ninguno'.", "text", { validation: { minLength: 2, maxLength: 240 }, next: "entrega_tipo" }),
    choice("entrega_tipo", "¿Preferís recibir el pedido a domicilio o retirarlo?", "buttons", [
      ["domicilio", "Envío a domicilio", "entrega_localidad"],
      ["retiro", "Retiro", "cliente_nombre"],
    ]),
    question("entrega_localidad", "¿En qué localidad y provincia necesitás recibirlo?", "text", { validation: { minLength: 3, maxLength: 160 }, next: "entrega_direccion" }),
    question("entrega_direccion", "¿Cuál es la dirección de entrega? Indicá calle, número, barrio y referencias útiles.", "text", { validation: { minLength: 5, maxLength: 240 }, next: "cliente_nombre" }),
    question("cliente_nombre", "¿A nombre de quién registramos la solicitud?", "text", { validation: { minLength: 2, maxLength: 120 }, next: "cliente_telefono" }),
    question("cliente_telefono", "¿Qué teléfono de contacto podemos usar? Incluí código de área, solo números.", "contact", { next: "cliente_pago" }),
    question("cliente_pago", "¿Tenés alguna preferencia de pago? Indicala o escribí 'a coordinar'. El asesor confirmará los medios disponibles.", "text", { validation: { minLength: 2, maxLength: 100 }, next: "cliente_observaciones" }),
    question("cliente_observaciones", "¿Hay algo más que debamos saber? Si no, escribí 'ninguno'.", "text", { validation: { minLength: 2, maxLength: 250 } }),
  ];
  const base = createEmptyChatbotFlow();
  return {
    ...base,
    name: "Pinturería - Asistente de ventas",
    description: "Recibe consultas de pinturas, impermeabilización y otros productos; reúne datos para que un asesor verifique precio, disponibilidad y coordinación. No cotiza automáticamente.",
    welcomeMessage: "¡Hola! Bienvenido/a a Hogarcril & Pinteface Pinturas. Soy el asistente virtual y voy a ayudarte a preparar tu pedido. Elegí una de las opciones para comenzar. Si necesitás una persona, podés escribir 'asesor' en cualquier momento.",
    closingMessage: "¡Gracias por confirmar tus datos! Recibimos tu solicitud. Un vendedor verificará disponibilidad, precio y condiciones antes de coordinar el pedido.",
    invalidMessage: "No pude interpretar tu respuesta. Elegí una de las opciones indicadas o escribí la información solicitada. También podés escribir 'asesor' si necesitás ayuda.",
    maxAttempts: 3,
    startQuestionId: "question_necesidad",
    confirmation: {
      enabled: true,
      prompt: "Revisá los datos de tu solicitud. ¿Confirmás que son correctos? Precio, disponibilidad, envío y condiciones comerciales quedan sujetos a verificación del vendedor.",
      confirmLabel: "Confirmar datos",
      editLabel: "Modificar datos",
    },
    transfer: {
      onComplete: true,
      humanKeywords: ["asesor", "asesora", "vendedor", "vendedora", "humano", "humana", "persona", "hablar con alguien"],
      message: "Tu solicitud pasó a atención humana. Un integrante del equipo continuará para verificar los detalles comerciales y coordinar.",
    },
    questions,
  };
}
