import { createElement, useState } from "react";
import { ListChecks, MessageSquareText, Phone, Tags } from "lucide-react";
import AdminVendors from "../AdminVendors.jsx";
import LabelsAdmin from "../LabelsAdmin.jsx";
import TasksPanel from "../TasksPanel.jsx";
import TemplatesPanel from "../TemplatesPanel.jsx";

const TABS = [
  { id: "numbers", label: "Números y vendedores", icon: Phone },
  { id: "templates", label: "Plantillas", icon: MessageSquareText },
  { id: "labels", label: "Etiquetas", icon: Tags },
  { id: "tasks", label: "Tareas", icon: ListChecks },
];

export default function AdminSettings() {
  const [tab, setTab] = useState("numbers");
  return (
    <div className="space-y-5" data-testid="admin-settings">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Configuración</p>
        <h2 className="mt-1 text-2xl font-bold md:text-3xl">Administración del CRM</h2>
        <p className="mt-1 text-sm opacity-65">Configuraciones existentes de números, responsables, plantillas, etiquetas y tareas.</p>
      </header>
      <nav className="flex flex-wrap gap-2 rounded-2xl border border-base-300 bg-base-100 p-2" aria-label="Secciones de configuración">
        {TABS.map(({ id, label, icon: Icon }) => <button type="button" key={id} onClick={() => setTab(id)} aria-current={tab === id ? "page" : undefined} className={`btn btn-sm gap-2 ${tab === id ? "btn-primary" : "btn-ghost"}`}>{createElement(Icon, { className: "h-4 w-4" })}{label}</button>)}
      </nav>
      {tab === "numbers" ? <AdminVendors /> : null}
      {tab === "templates" ? <TemplatesPanel /> : null}
      {tab === "labels" ? <LabelsAdmin /> : null}
      {tab === "tasks" ? <TasksPanel /> : null}
    </div>
  );
}
