import { useState } from "react";
import { Filter } from "lucide-react";
import CrmContactDetail from "./CrmContactDetail.jsx";
import MarketingPerformancePanel from "./MarketingPerformancePanel.jsx";

const INITIAL = { period: "30d", customStart: "", customEnd: "", seller: "all", customerZone: "all", waba: "all", source: "all", campaign: "all", scope: "current" };

export default function MarketingWorkspace() {
  const [draft, setDraft] = useState(INITIAL);
  const [filters, setFilters] = useState(INITIAL);
  const [contactId, setContactId] = useState("");
  const setField = (key, value) => setDraft((current) => ({ ...current, [key]: value }));

  return (
    <div className="space-y-4" data-testid="marketing-workspace">
      <section className="rounded-2xl border border-base-300 bg-base-100 p-4 shadow-sm">
        <div className="flex flex-wrap items-end gap-3">
          <label className="form-control"><span className="label-text mb-1 text-xs">Período</span><select className="select select-bordered select-sm" value={draft.period} onChange={(event) => setField("period", event.target.value)}><option value="today">Hoy</option><option value="yesterday">Ayer</option><option value="7d">Últimos 7 días</option><option value="month">Mes actual</option><option value="30d">Últimos 30 días</option><option value="custom">Rango personalizado</option></select></label>
          {draft.period === "custom" ? <><label className="form-control"><span className="label-text mb-1 text-xs">Desde</span><input className="input input-bordered input-sm" type="date" value={draft.customStart} onChange={(event) => setField("customStart", event.target.value)} /></label><label className="form-control"><span className="label-text mb-1 text-xs">Hasta</span><input className="input input-bordered input-sm" type="date" value={draft.customEnd} onChange={(event) => setField("customEnd", event.target.value)} /></label></> : null}
          <button type="button" className="btn btn-sm btn-primary" onClick={() => setFilters({ ...draft })}><Filter className="h-4 w-4" /> Aplicar período</button>
        </div>
        <p className="mt-3 text-xs opacity-60">Las cuentas, campañas y anuncios disponibles se seleccionan dentro del panel. La atribución conserva la coincidencia exacta implementada en backend.</p>
      </section>
      <MarketingPerformancePanel filters={filters} onSelectContact={setContactId} />
      {contactId ? <CrmContactDetail conversationId={contactId} isAdmin onClose={() => setContactId("")} /> : null}
    </div>
  );
}
