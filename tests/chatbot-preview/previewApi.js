const clone = (value) => structuredClone(value);
const now = () => new Date().toISOString();

const baseDraft = {
  schemaVersion: 1,
  id: "flujo_demo",
  name: "Calificación comercial",
  description: "Recorrido de demostración para la verificación visual aislada.",
  welcomeMessage: "¡Hola! Te haré unas preguntas breves.",
  closingMessage: "Gracias por la información.",
  invalidMessage: "No pude validar esa respuesta.",
  maxAttempts: 3,
  startQuestionId: "interes",
  transfer: {
    onComplete: true,
    humanKeywords: ["vendedor", "asesor"],
    message: "Un vendedor continuará la atención.",
  },
  questions: [
    {
      id: "interes",
      key: "interes",
      prompt: "¿Qué solución te interesa?",
      type: "buttons",
      required: true,
      invalidMessage: null,
      validation: {},
      options: [
        { id: "crm", label: "CRM", value: "crm", nextQuestionId: "presupuesto" },
        { id: "marketing", label: "Marketing", value: "marketing", nextQuestionId: "presupuesto" },
      ],
      branches: [],
      nextQuestionId: "presupuesto",
    },
    {
      id: "presupuesto",
      key: "presupuesto",
      prompt: "¿Cuál es tu presupuesto aproximado?",
      type: "number",
      required: true,
      invalidMessage: "Ingresá un importe válido.",
      validation: { min: 1 },
      options: [],
      branches: [
        { operator: "equals", value: "5000", values: [], nextQuestionId: "contacto" },
      ],
      nextQuestionId: "contacto",
    },
    {
      id: "contacto",
      key: "contacto",
      prompt: "Compartí un teléfono de contacto.",
      type: "contact",
      required: true,
      invalidMessage: null,
      validation: {},
      options: [],
      branches: [],
      nextQuestionId: null,
    },
  ],
};

let sequence = 1;
let flows = [{
  id: "flujo_demo",
  name: baseDraft.name,
  description: baseDraft.description,
  businessPhoneId: "109876543210",
  status: "draft",
  runtimeEnabled: false,
  revision: 1,
  versionCount: 0,
  publishedVersion: null,
  hasUnpublishedChanges: true,
  updatedAt: now(),
  draft: clone(baseDraft),
}, {
  id: "flujo_secundario",
  name: "Asistente secundario",
  description: "Segundo asistente para comprobar aislamiento visual.",
  businessPhoneId: null,
  status: "draft",
  runtimeEnabled: false,
  revision: 1,
  versionCount: 0,
  publishedVersion: null,
  hasUnpublishedChanges: true,
  updatedAt: now(),
  draft: {
    ...clone(baseDraft),
    id: "flujo_secundario",
    name: "Asistente secundario",
    welcomeMessage: "Hola desde el asistente secundario.",
    startQuestionId: "consulta_secundaria",
    questions: [{
      id: "consulta_secundaria",
      key: "consulta_secundaria",
      prompt: "¿Qué consulta secundaria querés realizar?",
      type: "text",
      required: true,
      invalidMessage: null,
      validation: { minLength: 2 },
      options: [],
      branches: [],
      nextQuestionId: null,
    }],
  },
}];
const versions = new Map();
let runtimeConfig = {
  phoneId: "109876543210",
  revision: 0,
  flowId: "",
  version: null,
  defaultSellerUid: null,
  defaultSellerEmail: null,
  maxMessagesPerSession: 20,
  maxMessagesPerMinute: 10,
  maxSendAttempts: 3,
  requestedEnabled: false,
  enabled: false,
  connectionStatus: { ready: false, checks: { runtimeFlag: false, sendFlag: false, allowlisted: false, tokenConfigured: false, metaConnectionVerified: false } },
};

function summary(flow) {
  const { draft: _draft, ...rest } = flow;
  return clone(rest);
}

function byId(id) {
  const flow = flows.find((item) => item.id === id && item.status !== "deleted");
  if (!flow) throw Object.assign(new Error("Flujo inexistente"), { status: 404 });
  return flow;
}

function validate(flow) {
  const errors = [];
  if (!String(flow?.name || "").trim()) errors.push({ path: "name", code: "required", message: "El nombre del flujo es obligatorio." });
  if (!flow?.questions?.length) errors.push({ path: "questions", code: "required", message: "El flujo debe incluir preguntas." });
  (flow?.questions || []).forEach((question, index) => {
    if (!String(question.prompt || "").trim()) errors.push({ path: `questions[${index}].prompt`, code: "required", message: "La pregunta no puede estar vacía." });
  });
  return { valid: errors.length === 0, errors, warnings: [], flow: clone(flow) };
}

function mutation(id, expectedRevision, callback) {
  const flow = byId(id);
  if (flow.revision !== expectedRevision) {
    throw Object.assign(new Error("El flujo cambió en otra sesión."), {
      status: 409,
      details: { currentRevision: flow.revision },
    });
  }
  callback(flow);
  flow.revision += 1;
  flow.runtimeEnabled = false;
  flow.updatedAt = now();
  return { flow: clone(flow) };
}

export const previewApi = {
  async listChatbotCatalogs() {
    return { catalogs: [] };
  },
  async listChatbotRuntimeConfigs() {
    return {
      configs: [clone(runtimeConfig)],
      numbers: [{ id: "109876543210", display: "+54 9 11 1111 1111", active: true }],
      vendors: [{ uid: "seller-demo", email: "seller@prueba.local", name: "Vendedor demo" }],
      flows: [{ id: "flujo_publicado", name: "Flujo publicado de prueba", businessPhoneId: "109876543210", status: "published", publishedVersion: 1 }],
    };
  },
  async updateChatbotRuntimeConfig(config) {
    if (Number(config.expectedRevision) !== runtimeConfig.revision) throw Object.assign(new Error("Conflicto"), { status: 409, details: { currentRevision: runtimeConfig.revision } });
    runtimeConfig = {
      ...runtimeConfig,
      ...clone(config),
      revision: runtimeConfig.revision + 1,
      enabled: false,
      connectionStatus: { ready: false, checks: { runtimeFlag: false, sendFlag: false, allowlisted: false, tokenConfigured: false, metaConnectionVerified: false } },
    };
    return { config: clone(runtimeConfig) };
  },
  async listChatbotFlows() {
    return { flows: flows.filter((flow) => flow.status !== "deleted").map(summary) };
  },
  async getChatbotFlow(id) {
    return { flow: clone(byId(id)) };
  },
  async validateChatbotFlow(flow) {
    return { chatbot: validate(flow) };
  },
  async createChatbotFlow(draft, businessPhoneId) {
    const id = `flujo_${++sequence}`;
    const storedDraft = { ...clone(draft), id };
    const flow = {
      id,
      name: storedDraft.name,
      description: storedDraft.description,
      businessPhoneId: businessPhoneId || null,
      status: "draft",
      runtimeEnabled: false,
      revision: 1,
      versionCount: 0,
      publishedVersion: null,
      hasUnpublishedChanges: true,
      updatedAt: now(),
      draft: storedDraft,
    };
    flows.push(flow);
    return { flow: clone(flow) };
  },
  async updateChatbotFlow(id, expectedRevision, draft, businessPhoneId) {
    if (draft.name.includes("[conflicto]")) {
      throw Object.assign(new Error("El flujo cambió en otra sesión."), { status: 409, details: { currentRevision: expectedRevision + 1 } });
    }
    return mutation(id, expectedRevision, (flow) => {
      flow.draft = { ...clone(draft), id };
      flow.name = draft.name;
      flow.description = draft.description;
      flow.businessPhoneId = businessPhoneId || null;
      flow.hasUnpublishedChanges = true;
    });
  },
  async duplicateChatbotFlow(id, expectedRevision) {
    const source = byId(id);
    if (source.revision !== expectedRevision) throw Object.assign(new Error("Conflicto"), { status: 409, details: { currentRevision: source.revision } });
    const copyId = `flujo_${++sequence}`;
    const copy = {
      ...clone(source),
      id: copyId,
      name: `${source.name} (copia)`,
      status: "draft",
      revision: 1,
      versionCount: 0,
      publishedVersion: null,
      runtimeEnabled: false,
      draft: { ...clone(source.draft), id: copyId, name: `${source.name} (copia)` },
    };
    flows.push(copy);
    return { flow: clone(copy) };
  },
  async deleteChatbotFlow(id, expectedRevision) {
    return mutation(id, expectedRevision, (flow) => { flow.status = "deleted"; });
  },
  async publishChatbotFlow(id, expectedRevision) {
    const result = mutation(id, expectedRevision, (flow) => {
      flow.status = "published";
      flow.versionCount += 1;
      flow.publishedVersion = flow.versionCount;
      flow.hasUnpublishedChanges = false;
      const entries = versions.get(id) || [];
      entries.unshift({
        id: `v${String(flow.versionCount).padStart(8, "0")}`,
        version: flow.versionCount,
        flow: clone(flow.draft),
        runtimeEnabled: false,
        publishedAt: now(),
        publishedByEmail: "admin@prueba.local",
      });
      versions.set(id, entries);
    });
    return { ...result, version: result.flow.publishedVersion };
  },
  async listChatbotFlowVersions(id) {
    return { versions: clone(versions.get(id) || []) };
  },
  async restoreChatbotFlowVersion(id, expectedRevision, version) {
    return mutation(id, expectedRevision, (flow) => {
      const snapshot = (versions.get(id) || []).find((item) => item.version === version);
      if (!snapshot) throw Object.assign(new Error("Versión inexistente"), { status: 404 });
      flow.draft = clone(snapshot.flow);
      flow.name = snapshot.flow.name;
      flow.description = snapshot.flow.description;
      flow.status = "draft";
      flow.hasUnpublishedChanges = true;
    });
  },
  async simulateChatbotFlow(flow, responses) {
    const validation = validate(flow);
    if (!validation.valid) return { chatbot: { ok: false, validation, state: null } };
    const messages = [];
    if (flow.welcomeMessage) messages.push({ kind: "welcome", body: flow.welcomeMessage });
    const human = responses.some((value) => typeof value === "string" && flow.transfer.humanKeywords.some((keyword) => value.toLowerCase().includes(keyword)));
    let index = human ? Math.max(0, responses.length - 1) : Math.min(responses.length, flow.questions.length);
    const lastAskedIndex = Math.min(index, flow.questions.length - 1);
    for (let position = 0; position <= lastAskedIndex; position += 1) {
      const question = flow.questions[position];
      if (question) messages.push({ kind: "question", body: question.prompt, questionId: question.id });
    }
    const status = human ? "READY_FOR_HUMAN" : index >= flow.questions.length ? "READY_FOR_HUMAN" : "WAITING_FOR_CUSTOMER";
    if (human || index >= flow.questions.length) messages.push({ kind: "transfer", body: flow.transfer.message });
    return { chatbot: { ok: true, validation, state: { status, currentQuestionId: flow.questions[index]?.id || null, messages, transferReason: human ? "CUSTOMER_REQUESTED_HUMAN" : index >= flow.questions.length ? "FLOW_COMPLETED" : null } } };
  },
  async simulateChatbotAssistant({ flowId, source, version, responses = [], draft = null }) {
    const stored = byId(flowId);
    const snapshot = source === "published"
      ? (versions.get(flowId) || []).find((item) => item.version === Number(version))?.flow
      : null;
    const flow = clone(snapshot || draft || stored.draft);
    const values = responses.map((entry) => entry?.value ?? entry);
    const result = await previewApi.simulateChatbotFlow(flow, values);
    const state = result.chatbot.state;
    return {
      simulation: {
        ok: true,
        assistant: { id: flowId, name: flow.name },
        source: { type: source, label: source === "published" ? `Versión publicada v${version}` : `Borrador actual · revisión ${stored.revision}` },
        catalog: { id: null, name: null, activeProductCount: 0, resolutionMethod: "not_required" },
        warnings: [],
        humanKeyword: flow.transfer?.humanKeywords?.[0] || null,
        validation: result.chatbot.validation,
        transcript: state.messages.map((message, index) => ({ id: `bot-${index}`, kind: "bot", type: "text", body: message.body, options: [] })),
        state,
        currentQuestion: flow.questions.find((question) => question.id === state.currentQuestionId) || null,
        quote: null,
        transfer: null,
        effects: { firestoreWrites: 0, metaCalls: 0, ordersCreated: 0, opportunitiesCreated: 0 },
      },
    };
  },
};
