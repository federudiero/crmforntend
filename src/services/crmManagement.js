import { auth } from "../firebase.js";

const CONFIGURED_API_BASE = (import.meta.env.VITE_API_BASE || "").replace(/\/$/, "");
const API_BASE = import.meta.env.DEV ? "" : CONFIGURED_API_BASE;

async function crmRequest(action, payload = {}) {
  const user = auth.currentUser;
  if (!user) throw new Error("La sesión expiró. Volvé a iniciar sesión.");
  if (!import.meta.env.DEV && !API_BASE) throw new Error("Falta configurar VITE_API_BASE.");

  const token = await user.getIdToken();
  const response = await fetch(`${API_BASE}/api/crmManagement`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ action, ...payload }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data?.ok === false) {
    const error = new Error(data?.error || `Error HTTP ${response.status}`);
    error.status = response.status;
    error.details = data?.details || null;
    throw error;
  }
  return data;
}

export const getCrmDashboard = (filters = {}) => crmRequest("dashboard", { filters });
export const getCrmContactDetail = (conversationId) =>
  crmRequest("detail", { conversationId });
export const changeCrmStatus = (conversationId, status, reason = "") =>
  crmRequest("status", { conversationId, status, reason });
export const addCrmNote = (conversationId, note) =>
  crmRequest("note", { conversationId, note });
export const scheduleCrmFollowUp = (conversationId, followUpAt, note = "") =>
  crmRequest("follow_up", { conversationId, followUpAt, note });
export const completeCrmFollowUp = (conversationId) =>
  crmRequest("complete_follow_up", { conversationId });
export const registerWhatsappOpen = (conversationId) =>
  crmRequest("open_whatsapp", { conversationId });
export const claimCrmConversation = (conversationId) =>
  crmRequest("claim", { conversationId });
export const assignCrmConversation = (conversationId, vendor) =>
  crmRequest("assign", {
    conversationId,
    assignedToUid: vendor?.uid || "",
    assignedToEmail: vendor?.email || "",
    assignedToName: vendor?.name || vendor?.email || "",
  });
export const takeChatbotConversation = (conversationId) =>
  crmRequest("chatbot_takeover", { conversationId });
export const sendCentralHumanMessage = (conversationId, text, requestId) =>
  crmRequest("central_human_send", { conversationId, text, requestId });


export const updateCrmClassification = (conversationId, classification) =>
  crmRequest("classification", { conversationId, ...classification });
export const updateCrmEconomics = (conversationId, economics) =>
  crmRequest("economics", { conversationId, ...economics });
export const retryMetaPurchaseConversion = (conversationId) =>
  crmRequest("conversion_retry", { conversationId });
export const processPendingMetaConversions = (limit = 10) =>
  crmRequest("conversion_process_pending", { limit });
export const getMarketingDashboard = (filters = {}) =>
  crmRequest("marketing_dashboard", { filters });
export const getCrmZoneContacts = (filters, customerZone, page = 1) =>
  crmRequest("zone_contacts", { filters, customerZone, page });

export const getCoexistenceConfig = () => crmRequest("coexistence_config");
export const createCoexistenceSession = () => crmRequest("coexistence_session_create");
export const completeCoexistence = (payload) => crmRequest("coexistence_complete", payload);
export const getCoexistenceStatus = () => crmRequest("coexistence_status");
export const requestCoexistenceDisconnect = (phoneId) =>
  crmRequest("coexistence_disconnect_request", { phoneId });

export const validateChatbotFlow = (flow) => crmRequest("chatbot_validate", { flow });
export const simulateChatbotFlow = (flow, responses = []) =>
  crmRequest("chatbot_simulate", { flow, responses });
export const simulateChatbotAssistant = ({ flowId, source, version = null, responses = [], draft = null }) =>
  crmRequest("chatbot_assistant_simulate", {
    flowId,
    source,
    version,
    responses,
    ...(source === "draft" && draft ? { draft } : {}),
  });
export const listChatbotFlows = (includeDeleted = false) =>
  crmRequest("chatbot_flows_list", { includeDeleted });
export const getChatbotFlow = (flowId) => crmRequest("chatbot_flow_get", { flowId });
export const createChatbotFlow = (flow, businessPhoneId = "") =>
  crmRequest("chatbot_flow_create", { flow, businessPhoneId });
export const updateChatbotFlow = (flowId, expectedRevision, flow, businessPhoneId = "") =>
  crmRequest("chatbot_flow_update", { flowId, expectedRevision, flow, businessPhoneId });
export const deleteChatbotFlow = (flowId, expectedRevision) =>
  crmRequest("chatbot_flow_delete", { flowId, expectedRevision });
export const duplicateChatbotFlow = (flowId, expectedRevision, name = "") =>
  crmRequest("chatbot_flow_duplicate", { flowId, expectedRevision, name });
export const publishChatbotFlow = (flowId, expectedRevision) =>
  crmRequest("chatbot_flow_publish", { flowId, expectedRevision });
export const listChatbotFlowVersions = (flowId) =>
  crmRequest("chatbot_flow_versions", { flowId });
export const restoreChatbotFlowVersion = (flowId, expectedRevision, version) =>
  crmRequest("chatbot_flow_restore", { flowId, expectedRevision, version });
export const listChatbotRuntimeConfigs = () =>
  crmRequest("chatbot_runtime_configs_list");
export const updateChatbotRuntimeConfig = (config) =>
  crmRequest("chatbot_runtime_config_update", config);
export const reactivateChatbotSession = (conversationId, expectedRevision) =>
  crmRequest("chatbot_runtime_reactivate", { conversationId, expectedRevision });

// Catálogos comerciales por número, gestionados exclusivamente mediante backend.
export const listChatbotCatalogs = () => crmRequest("chatbot_catalogs_list");
export const createChatbotCatalog = (catalog) => crmRequest("chatbot_catalog_create", catalog);
export const updateChatbotCatalog = (catalogId, expectedRevision, catalog) => crmRequest("chatbot_catalog_update", { ...catalog, catalogId, expectedRevision });
export const assignChatbotCatalog = (phoneId, catalogId, expectedRevision) => crmRequest("chatbot_catalog_assign", { phoneId, catalogId, expectedRevision });

export async function previewChatbotCatalogPdf(catalogId, file) {
  const user = auth.currentUser;
  if (!user) throw new Error("La sesión expiró. Volvé a iniciar sesión.");
  if (!import.meta.env.DEV && !API_BASE) throw new Error("Falta configurar VITE_API_BASE.");
  const token = await user.getIdToken();
  const body = new FormData();
  body.append("catalogId", catalogId);
  body.append("file", file, file.name || "catalogo.pdf");
  const response = await fetch(`${API_BASE}/api/catalogImport`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data?.ok === false) {
    const error = new Error(data?.error || `Error HTTP ${response.status}`);
    error.status = response.status;
    error.code = data?.code || null;
    throw error;
  }
  return data;
}

export const confirmChatbotCatalogImport = (payload) =>
  crmRequest("chatbot_catalog_import_confirm", payload);
export const listChatbotCatalogImports = (catalogId) =>
  crmRequest("chatbot_catalog_imports_list", { catalogId });
export const revertChatbotCatalogImport = (importId, expectedRevision) =>
  crmRequest("chatbot_catalog_import_revert", { importId, expectedRevision });

// Estimación administrativa sin pedido, sin envíos y sin modificar inventario.
export const previewChatbotCatalogQuote = (phoneId, items, expectedCatalogRevision, expectedCatalogId) =>
  crmRequest("chatbot_catalog_quote_preview", { phoneId, items, expectedCatalogRevision, expectedCatalogId });
