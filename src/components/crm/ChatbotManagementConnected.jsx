import { createElement, useState } from "react";
import { BarChart3, BookOpen, GitBranch, MessageCircle } from "lucide-react";
import ChatbotManagement from "./ChatbotManagement.jsx";
import ChatbotInbox from "./ChatbotInbox.jsx";
import ChatbotCatalogPanel from "./ChatbotCatalogPanel.jsx";
import ChatbotStatisticsPanel from "./ChatbotStatisticsPanel.jsx";
import {
  createChatbotFlow,
  deleteChatbotFlow,
  duplicateChatbotFlow,
  getChatbotFlow,
  listChatbotFlows,
  listChatbotFlowVersions,
  listChatbotRuntimeConfigs,
  listChatbotCatalogs,
  publishChatbotFlow,
  restoreChatbotFlowVersion,
  simulateChatbotFlow,
  simulateChatbotAssistant,
  updateChatbotFlow,
  updateChatbotRuntimeConfig,
  validateChatbotFlow,
} from "../../services/crmManagement.js";

const chatbotApi = Object.freeze({
  createChatbotFlow, deleteChatbotFlow, duplicateChatbotFlow, getChatbotFlow,
  listChatbotFlows, listChatbotFlowVersions, listChatbotRuntimeConfigs, listChatbotCatalogs,
  publishChatbotFlow, restoreChatbotFlowVersion, simulateChatbotFlow,
  simulateChatbotAssistant,
  updateChatbotFlow, updateChatbotRuntimeConfig, validateChatbotFlow,
});

const SECTIONS = [
  { id: "inbox", label: "Bandeja de oportunidades", icon: MessageCircle },
  { id: "flows", label: "Flujos y simulador", icon: GitBranch },
  { id: "catalogs", label: "Catálogos por número", icon: BookOpen },
  { id: "statistics", label: "Estadísticas", icon: BarChart3 },
];

export default function ChatbotManagementConnected() {
  const [section, setSection] = useState("inbox");
  return <div className="space-y-4" data-testid="chatbot-module">
    <nav className="flex flex-wrap gap-2" aria-label="Secciones del chatbot">
      {SECTIONS.map(({ id, label, icon: Icon }) => <button key={id} type="button" onClick={() => setSection(id)}
        aria-current={section === id ? "page" : undefined}
        className={`btn btn-sm gap-2 ${section === id ? "btn-primary" : "btn-outline"}`}>{createElement(Icon, { className: "h-4 w-4" })}{label}</button>)}
    </nav>
    {section === "inbox" ? <ChatbotInbox /> : section === "catalogs" ? <ChatbotCatalogPanel /> : section === "statistics" ? <ChatbotStatisticsPanel /> : <ChatbotManagement api={chatbotApi} />}
  </div>;
}
