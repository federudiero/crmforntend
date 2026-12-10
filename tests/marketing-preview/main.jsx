import React from "react";
import { createRoot } from "react-dom/client";
import MarketingPerformancePanel from "../../src/components/crm/MarketingPerformancePanel.jsx";
import "../../src/index.css";

const filters = { period: "custom", customStart: "2026-12-01", customEnd: "2026-12-11", scope: "current" };

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <main className="min-h-screen p-4 bg-base-200">
      <MarketingPerformancePanel filters={filters} onSelectContact={(id) => { window.__selectedContact = id; }} />
    </main>
  </React.StrictMode>,
);
