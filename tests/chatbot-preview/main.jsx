import React, { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import ChatbotManagement from "../../src/components/crm/ChatbotManagement.jsx";
import "../../src/index.css";
import { previewApi } from "./previewApi.js";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <div className="min-h-screen bg-base-200 p-3 md:p-6">
      <ChatbotManagement api={previewApi} />
    </div>
  </StrictMode>
);
