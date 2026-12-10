export const CHATBOT_QUESTION_TYPES = Object.freeze([
  { value: "text", label: "Texto" },
  { value: "number", label: "Número" },
  { value: "buttons", label: "Botones" },
  { value: "list", label: "Lista" },
  { value: "location", label: "Ubicación" },
  { value: "contact", label: "Dato de contacto" },
]);

export const CHATBOT_BRANCH_OPERATORS = Object.freeze([
  { value: "equals", label: "Es igual a" },
  { value: "not_equals", label: "No es igual a" },
  { value: "contains", label: "Contiene" },
  { value: "in", label: "Está dentro de" },
  { value: "exists", label: "Tiene respuesta" },
]);

function randomPart() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID().replaceAll("-", "").slice(0, 12);
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export function createEditorId(prefix = "item") {
  return `${prefix}_${randomPart()}`.slice(0, 80);
}

export function cloneEditorValue(value) {
  return value == null ? value : structuredClone(value);
}

export function createChatbotQuestion() {
  const id = createEditorId("question");
  return {
    id,
    key: id,
    prompt: "",
    type: "text",
    required: true,
    invalidMessage: null,
    options: [],
    validation: {},
    branches: [],
    nextQuestionId: null,
  };
}

export function createChatbotOption() {
  return {
    id: createEditorId("option"),
    label: "",
    value: "",
    nextQuestionId: null,
  };
}

export function createChatbotBranch() {
  return {
    operator: "equals",
    value: "",
    values: [],
    nextQuestionId: null,
  };
}

export function createEmptyChatbotFlow() {
  const firstQuestion = createChatbotQuestion();
  return {
    schemaVersion: 1,
    id: null,
    name: "",
    description: "",
    welcomeMessage: "",
    closingMessage: "",
    invalidMessage: "No pude validar esa respuesta. Intentá nuevamente.",
    maxAttempts: 3,
    startQuestionId: firstQuestion.id,
    confirmation: {
      enabled: false,
      prompt: "Revisá los datos de tu solicitud. ¿Confirmás que son correctos?",
      confirmLabel: "Confirmar pedido",
      editLabel: "Modificar datos",
    },
    transfer: {
      onComplete: true,
      humanKeywords: ["vendedor", "asesor", "persona", "humano"],
      message: "Gracias. Un vendedor continuará la atención.",
    },
    questions: [firstQuestion],
  };
}

export function normalizeFlowForEditor(input) {
  const source = cloneEditorValue(input) || createEmptyChatbotFlow();
  const questions = Array.isArray(source.questions) && source.questions.length
    ? source.questions.map((question) => ({
        ...createChatbotQuestion(),
        ...question,
        options: Array.isArray(question?.options) ? question.options : [],
        validation: question?.validation && typeof question.validation === "object" ? question.validation : {},
        branches: Array.isArray(question?.branches) ? question.branches : [],
      }))
    : [createChatbotQuestion()];
  const transfer = source.transfer && typeof source.transfer === "object" ? source.transfer : {};
  return {
    ...createEmptyChatbotFlow(),
    ...source,
    startQuestionId: source.startQuestionId || questions[0].id,
    maxAttempts: Number(source.maxAttempts) || 3,
    confirmation: {
      ...createEmptyChatbotFlow().confirmation,
      ...(source.confirmation && typeof source.confirmation === "object" ? source.confirmation : {}),
    },
    transfer: {
      onComplete: transfer.onComplete !== false,
      humanKeywords: Array.isArray(transfer.humanKeywords) ? transfer.humanKeywords : [],
      message: String(transfer.message || ""),
    },
    questions,
  };
}

export function appendQuestion(flow) {
  const next = normalizeFlowForEditor(flow);
  next.questions.push(createChatbotQuestion());
  return next;
}

export function moveQuestion(flow, index, direction) {
  const next = normalizeFlowForEditor(flow);
  const target = index + direction;
  if (index < 0 || index >= next.questions.length || target < 0 || target >= next.questions.length) return next;
  const [question] = next.questions.splice(index, 1);
  next.questions.splice(target, 0, question);
  return next;
}

export function duplicateQuestion(flow, index) {
  const next = normalizeFlowForEditor(flow);
  const source = next.questions[index];
  if (!source) return next;
  const id = createEditorId("question");
  const copy = {
    ...cloneEditorValue(source),
    id,
    key: id,
    options: (source.options || []).map((option) => ({
      ...cloneEditorValue(option),
      id: createEditorId("option"),
    })),
  };
  next.questions.splice(index + 1, 0, copy);
  return next;
}

export function removeQuestion(flow, index) {
  const next = normalizeFlowForEditor(flow);
  if (next.questions.length <= 1 || !next.questions[index]) return next;
  const removedId = next.questions[index].id;
  next.questions.splice(index, 1);
  next.questions = next.questions.map((question) => ({
    ...question,
    nextQuestionId: question.nextQuestionId === removedId ? null : question.nextQuestionId,
    options: (question.options || []).map((option) => ({
      ...option,
      nextQuestionId: option.nextQuestionId === removedId ? null : option.nextQuestionId,
    })),
    branches: (question.branches || []).map((branch) => ({
      ...branch,
      nextQuestionId: branch.nextQuestionId === removedId ? null : branch.nextQuestionId,
    })),
  }));
  if (next.startQuestionId === removedId) next.startQuestionId = next.questions[0].id;
  return next;
}

export function issuesForQuestion(issues, question, index) {
  const byIndex = `questions[${index}]`;
  const byId = `questions.${question.id}`;
  return (Array.isArray(issues) ? issues : []).filter((item) =>
    String(item?.path || "").startsWith(byIndex) || String(item?.path || "").startsWith(byId)
  );
}

export function formatChatbotDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("es-AR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
}
