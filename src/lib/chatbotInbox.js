export const INBOX_FILTERS = Object.freeze([
  { id: "all", label: "Todas" },
  { id: "bot", label: "Atendiendo bot" },
  { id: "help", label: "Necesitan asesor" },
  { id: "orders", label: "Pedidos confirmados" },
  { id: "human", label: "Atención humana" },
]);

export function isChatbotContact(contact) {
  return Boolean(contact && (contact.chatbotStatus || contact.chatbotFlowId || contact.chatbotOrderConfirmed || contact.chatbotTransferredAt));
}

export function inboxCategory(contact) {
  if (contact.chatbotOrderConfirmed) return "orders";
  if (["READY_FOR_HUMAN", "ERROR"].includes(contact.chatbotStatus)) return "help";
  if (contact.chatbotStatus === "HUMAN_ACTIVE") return "human";
  return "bot";
}

export function filterChatbotContacts(contacts, { tab = "all", query = "" } = {}) {
  const term = String(query).trim().toLocaleLowerCase("es");
  return (contacts || []).filter((contact) => {
    if (!isChatbotContact(contact)) return false;
    if (tab !== "all" && inboxCategory(contact) !== tab) return false;
    if (!term) return true;
    return [contact.name, contact.phone, contact.chatbotProduct, contact.chatbotLocality, contact.assignedToName]
      .some((value) => String(value || "").toLocaleLowerCase("es").includes(term));
  });
}

export function chatbotInboxSummary(contacts) {
  const rows = (contacts || []).filter(isChatbotContact);
  return {
    all: rows.length,
    bot: rows.filter((row) => inboxCategory(row) === "bot").length,
    help: rows.filter((row) => inboxCategory(row) === "help").length,
    orders: rows.filter((row) => inboxCategory(row) === "orders").length,
    human: rows.filter((row) => inboxCategory(row) === "human").length,
  };
}

export function chatbotCategoryLabel(contact) {
  switch (inboxCategory(contact)) {
    case "orders": return "Pedido confirmado · coordinar";
    case "help": return "Necesita asesor";
    case "human": return "Atención humana";
    default: return "Atendiendo chatbot";
  }
}
