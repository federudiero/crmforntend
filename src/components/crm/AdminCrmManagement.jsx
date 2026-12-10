import { createElement, useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Clock3,
  Filter,
  MessageCircle,
  RefreshCw,
  ShoppingCart,
  Users,
} from "lucide-react";
import { getCrmDashboard } from "../../services/crmManagement.js";
import {
  CRM_STATUS_OPTIONS,
  CRM_STATUS_TONES,
  formatDateTime,
  formatDuration,
  formatPercent,
  periodRange,
  statusLabel,
} from "../../lib/crmManagement.js";
import CrmContactDetail from "./CrmContactDetail.jsx";
import CrmExcelInsights from "./CrmExcelInsights.jsx";
import MarketingPerformancePanel from "./MarketingPerformancePanel.jsx";
import { CRM_QUALIFICATIONS, CRM_OUTCOMES } from "../../lib/crmClassification.js";

const INITIAL_FILTERS = {
  scope: "current",
  period: "30d",
  customStart: "",
  customEnd: "",
  seller: "all",
  zone: "all",
  customerZone: "all",
  qualification: "all",
  commercialOutcome: "all",
  status: "all",
  waba: "all",
  source: "all",
  campaign: "all",
  response: "all",
  sold: "all",
  overdue: false,
};

const EVENT_LABELS = {
  contact_created: "Contacto nuevo",
  opportunity_created: "Nueva oportunidad de cliente recurrente",
  inbound_message: "Mensaje entrante",
  assigned: "Asignación",
  reassigned: "Reasignación",
  status_changed: "Cambio de estado",
  note_created: "Nota interna",
  follow_up_scheduled: "Seguimiento creado",
  follow_up_modified: "Seguimiento modificado",
  follow_up_completed: "Seguimiento completado",
  seller_response: "Respuesta confirmada",
  outbound_message: "Mensaje saliente detectado",
  manual_attention: "Atención manual declarada",
  whatsapp_opened: "WhatsApp abierto",
  marked_sold: "Venta registrada",
  quote_updated: "Presupuesto actualizado",
  quote_cleared: "Presupuesto eliminado",
  confirmed_revenue_updated: "Facturación confirmada actualizada",
  confirmed_revenue_cleared: "Facturación confirmada eliminada",
};

function MetricCard({ icon, label, value, detail, tone = "primary" }) {
  const toneClass = {
    primary: "bg-primary/10 text-primary",
    success: "bg-success/10 text-success",
    warning: "bg-warning/10 text-warning",
    error: "bg-error/10 text-error",
    accent: "bg-accent/10 text-accent",
  }[tone];
  return (
    <div className="p-4 border shadow-sm rounded-2xl border-base-300 bg-base-100">
      <div className="flex items-start justify-between gap-3">
        <div><p className="text-xs font-semibold tracking-wide uppercase opacity-60">{label}</p><p className="mt-2 text-2xl font-bold tabular-nums">{value}</p></div>
        <div className={`flex items-center justify-center w-10 h-10 rounded-xl ${toneClass}`}>{createElement(icon, { className: "w-5 h-5" })}</div>
      </div>
      {detail ? <p className="mt-2 text-xs opacity-60">{detail}</p> : null}
    </div>
  );
}

function Panel({ title, subtitle, children, className = "" }) {
  return (
    <section className={`p-4 border shadow-sm md:p-5 rounded-2xl border-base-300 bg-base-100 ${className}`}>
      <div className="mb-4"><h3 className="font-semibold">{title}</h3>{subtitle ? <p className="mt-1 text-xs opacity-60">{subtitle}</p> : null}</div>
      {children}
    </section>
  );
}

function AdminChannelPerformance({ channelMetrics, scope }) {
  if (scope === "historical") {
    return (
      <Panel title="Canales de atención" subtitle="Los indicadores por número pertenecen únicamente a la nueva operación.">
        <p className="text-sm opacity-70">El archivo histórico no se mezcla con la actividad del chatbot central ni con los WhatsApp Business individuales.</p>
      </Panel>
    );
  }

  if (!channelMetrics?.centralConfigured && !channelMetrics?.individualConfigured) {
    return (
      <Panel title="Canales de atención" subtitle="Chat central y WhatsApp Business individuales">
        <div role="status" className="rounded-xl border border-warning/40 bg-warning/10 p-3 text-sm">
          No hay un canal central configurado ni números individuales verificados. No se muestran cifras estimadas ni contadores cero para canales no disponibles.
        </div>
      </Panel>
    );
  }

  const channels = [
    { id: "central", label: "Chat central · Cloud API", caption: "Chatbot y atención humana desde el CRM", available: channelMetrics.centralConfigured, data: channelMetrics.central },
    { id: "individual", label: "WhatsApp Business de vendedores", caption: "Actividad medida en números individuales conectados", available: channelMetrics.individualConfigured, data: channelMetrics.individual },
  ];

  return (
    <Panel title="Rendimiento por canal" subtitle="Operación nueva · mismo filtro de fechas, vendedor y origen del dashboard. Oportunidades, no mensajes ni contactos históricos.">
      <div className="grid gap-3 lg:grid-cols-2">
        {channels.map(({ id, label, caption, available, data: stats }) => (
          <article key={id} className="rounded-xl border border-base-300 bg-base-200/40 p-4">
            <h4 className="font-semibold">{label}</h4>
            <p className="mt-1 text-xs opacity-65">{caption}</p>
            {!available ? <p className="mt-4 text-sm text-warning">Canal no configurado. Métricas no disponibles.</p> : <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div><p className="text-xs opacity-65">Oportunidades</p><p className="text-xl font-bold tabular-nums">{stats?.opportunities ?? 0}</p></div>
              <div><p className="text-xs opacity-65">Respuestas verificadas</p><p className="text-xl font-bold tabular-nums">{stats?.verifiedResponses ?? 0}</p></div>
              <div><p className="text-xs opacity-65">Sin respuesta verificada</p><p className="text-xl font-bold tabular-nums">{stats?.withoutVerifiedResponse ?? 0}</p></div>
              <div><p className="text-xs opacity-65">Vendidos</p><p className="text-xl font-bold tabular-nums">{stats?.sold ?? 0}</p></div>
              <div><p className="text-xs opacity-65">Tiempo promedio verificado</p><p className="font-bold">{stats?.responseAverageSeconds == null ? "Sin medición" : formatDuration(stats.responseAverageSeconds)}</p></div>
              {id === "central" ? <div><p className="text-xs opacity-65">Pedidos confirmados por cliente</p><p className="text-xl font-bold tabular-nums">{stats?.ordersConfirmedByCustomer ?? 0}</p></div> : null}
            </div>}
          </article>
        ))}
      </div>
      {channelMetrics.unidentified?.opportunities > 0 ? (
        <p className="mt-3 text-sm text-warning">
          {channelMetrics.unidentified.opportunities} oportunidades sin número receptor identificable o registrado quedaron fuera de ambos canales. No se asignan automáticamente.
        </p>
      ) : null}
      {channelMetrics.individualByPhone?.length > 0 ? (
        <div className="mt-4">
          <h4 className="mb-2 text-sm font-semibold">Desglose por número individual registrado</h4>
          <div className="overflow-x-auto">
            <table className="table table-sm">
              <thead><tr><th>ID de número</th><th>Oportunidades</th><th>Respuestas verificadas</th><th>Vendidos</th><th>Respuesta promedio</th></tr></thead>
              <tbody>{channelMetrics.individualByPhone.map((phone) => (
                <tr key={phone.phoneId}>
                  <td>{phone.phoneId}</td>
                  <td>{phone.opportunities}</td>
                  <td>{phone.verifiedResponses}</td>
                  <td>{phone.sold}</td>
                  <td>{phone.responseAverageSeconds == null ? "Sin medición" : formatDuration(phone.responseAverageSeconds)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </div>
      ) : null}
      <p className="mt-3 text-xs opacity-60">Sin respuesta verificada no significa necesariamente que el vendedor no atendió. Solo se computan eventos disponibles y validados; los totales proceden del backend y no del límite de 500 contactos de la tabla.</p>
    </Panel>
  );
}

function BarList({ rows = [], total = 0, formatter = (value) => value, empty = "Sin datos" }) {
  const max = Math.max(1, ...rows.map((row) => row.count || 0));
  if (!rows.length) return <p className="text-sm opacity-60">{empty}</p>;
  return (
    <div className="space-y-3">
      {rows.slice(0, 12).map((row) => (
        <div key={row.key}>
          <div className="flex justify-between gap-3 mb-1 text-xs"><span className="truncate">{formatter(row.key)}</span><span className="font-semibold tabular-nums">{row.count}{total ? ` · ${formatPercent((row.count / total) * 100)}` : ""}</span></div>
          <div className="h-2 overflow-hidden rounded-full bg-base-200"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(3, (row.count / max) * 100)}%` }} /></div>
        </div>
      ))}
    </div>
  );
}

export default function AdminCrmManagement() {
  const [draft, setDraft] = useState(INITIAL_FILTERS);
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedId, setSelectedId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const range = periodRange(filters.period, filters.customStart, filters.customEnd);
      setData(await getCrmDashboard({ ...filters, ...range }));
    } catch (loadError) {
      setError(loadError?.message || "No se pudo cargar Gestión CRM.");
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    load();
  }, [load]);

  const metrics = data?.metrics || {};
  const options = data?.options || {};
  const funnel = useMemo(
    () => [
      { key: "Recibidos", count: metrics.contactsInPeriod || 0 },
      { key: "Atendidos", count: metrics.attended || 0 },
      { key: "Seguimiento", count: metrics.followUp || 0 },
      { key: "Vendidos", count: metrics.sold || 0 },
    ],
    [metrics.attended, metrics.contactsInPeriod, metrics.followUp, metrics.sold]
  );
  const responseDistribution = [
    { key: "Menos de 5 min", count: metrics.responseDistribution?.under5 || 0 },
    { key: "5 a 15 min", count: metrics.responseDistribution?.from5To15 || 0 },
    { key: "15 a 60 min", count: metrics.responseDistribution?.from15To60 || 0 },
    { key: "Más de 60 min", count: metrics.responseDistribution?.over60 || 0 },
  ];

  const setDraftField = (key, value) => setDraft((current) => ({ ...current, [key]: value }));
  const applyFilters = () => setFilters({ ...draft });
  const resetFilters = () => {
    setDraft(INITIAL_FILTERS);
    setFilters(INITIAL_FILTERS);
  };
  const focusSeller = (seller) => {
    const next = { ...filters, seller };
    setDraft(next);
    setFilters(next);
  };

  return (
    <div className="space-y-5" data-testid="admin-crm-management">
      <section className="p-5 overflow-hidden border shadow-sm rounded-3xl border-primary/20 bg-gradient-to-br from-primary/10 via-base-100 to-accent/10">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div><p className="text-xs font-semibold tracking-[0.18em] uppercase text-primary">Gestión CRM</p><h2 className="mt-2 text-2xl font-bold md:text-3xl">Control comercial y administrativo</h2><p className="max-w-3xl mt-2 text-sm opacity-70">Una vista consistente de contactos, atención, ventas, seguimientos y tiempos confirmados por Meta.</p></div>
          <button className="btn btn-sm btn-outline" onClick={load} disabled={loading}><RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /> Actualizar</button>
        </div>
      </section>

      <section className={`rounded-2xl border p-4 text-sm ${data?.operation?.scope === "historical" ? "border-warning/40 bg-warning/10" : "border-primary/30 bg-primary/10"}`} role="status">
        <div className="font-semibold">{data?.operation?.scope === "historical" ? "Archivo histórico — solo consulta administrativa" : "Nueva operación — chatbot, vendedores y anuncios"}</div>
        <p className="mt-1 opacity-75">{data?.operation?.note || "Cargando configuración de inicio de operación…"}</p>
        {data?.operation?.operationalStartAt ? <p className="mt-1 text-xs opacity-70">Inicio registrado: {formatDateTime(data.operation.operationalStartAt)}</p> : null}
        {!data?.operation?.operationalConfigured && data?.operation?.scope !== "historical" ? <p className="mt-2 font-medium text-warning">Para comenzar a medir, configurá CRM_OPERATION_START_AT en el backend. No se reutilizan ventas del CRM anterior.</p> : null}
      </section>

      <Panel title="Filtros" subtitle="Las métricas, bloques y tablas usan exactamente el mismo conjunto filtrado.">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
          <select className="select select-bordered select-sm" aria-label="Ciclo del CRM" value={draft.scope} onChange={(event) => setDraftField("scope", event.target.value)}>
            <option value="current">Operación nueva</option>
            <option value="historical">Histórico anterior</option>
          </select>
          <select className="select select-bordered select-sm" value={draft.period} onChange={(event) => setDraftField("period", event.target.value)}><option value="today">Hoy</option><option value="yesterday">Ayer</option><option value="7d">Últimos 7 días</option><option value="month">Mes actual</option><option value="30d">Últimos 30 días</option><option value="all">Todas las fechas de la vista</option><option value="custom">Rango personalizado</option></select>
          <select className="select select-bordered select-sm" value={draft.seller} onChange={(event) => setDraftField("seller", event.target.value)}><option value="all">Todos los vendedores</option>{options.vendors?.map((vendor) => <option value={vendor.uid || vendor.email} key={vendor.uid || vendor.email}>{vendor.name || vendor.email}</option>)}</select>
          <select className="select select-bordered select-sm" value={draft.zone} onChange={(event) => setDraftField("zone", event.target.value)}><option value="all">Todas las zonas</option>{options.zones?.map((zone) => <option value={zone} key={zone}>{zone}</option>)}</select>
          <select className="select select-bordered select-sm" value={draft.customerZone} onChange={(event) => setDraftField("customerZone", event.target.value)}><option value="all">Todas las localidades de clientes</option><option value="Sin identificar">Sin identificar</option>{options.customerZones?.map((zone) => <option value={zone} key={zone}>{zone}</option>)}</select>
          <select className="select select-bordered select-sm" value={draft.qualification} onChange={(event) => setDraftField("qualification", event.target.value)}><option value="all">Todas las calificaciones</option><option value="Sin clasificar">Sin clasificar</option>{CRM_QUALIFICATIONS.map((item) => <option key={item} value={item}>{item}</option>)}</select>
          <select className="select select-bordered select-sm" value={draft.commercialOutcome} onChange={(event) => setDraftField("commercialOutcome", event.target.value)}><option value="all">Todos los resultados Excel</option><option value="Sin clasificar">Sin clasificar</option>{CRM_OUTCOMES.map((item) => <option value={item} key={item}>{item}</option>)}</select>
          <select className="select select-bordered select-sm" value={draft.status} onChange={(event) => setDraftField("status", event.target.value)}><option value="all">Todos los estados</option>{CRM_STATUS_OPTIONS.map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select>
          <select className="select select-bordered select-sm" value={draft.waba} onChange={(event) => setDraftField("waba", event.target.value)}><option value="all">Todos los WABA</option>{options.wabaNumbers?.map((phoneId) => <option value={phoneId} key={phoneId}>{phoneId}</option>)}</select>
          <select className="select select-bordered select-sm" value={draft.source} onChange={(event) => setDraftField("source", event.target.value)}><option value="all">Todos los orígenes</option>{options.sources?.map((source) => <option value={source} key={source}>{source}</option>)}</select>
          <select className="select select-bordered select-sm" value={draft.campaign} onChange={(event) => setDraftField("campaign", event.target.value)}><option value="all">Todas las campañas</option>{options.campaigns?.map((campaign) => <option value={campaign} key={campaign}>{campaign}</option>)}</select>
          <select className="select select-bordered select-sm" value={draft.response} onChange={(event) => setDraftField("response", event.target.value)}><option value="all">Con/sin respuesta</option><option value="with">Con atención</option><option value="without">Sin atención</option></select>
          <select className="select select-bordered select-sm" value={draft.sold} onChange={(event) => setDraftField("sold", event.target.value)}><option value="all">Vendidos y no vendidos</option><option value="sold">Solo vendidos</option><option value="not_sold">Solo no vendidos</option></select>
          <label className="flex items-center gap-2 text-sm cursor-pointer"><input className="checkbox checkbox-sm" type="checkbox" checked={draft.overdue} onChange={(event) => setDraftField("overdue", event.target.checked)} /> Seguimiento vencido</label>
          {draft.period === "custom" ? <><input className="input input-bordered input-sm" type="date" value={draft.customStart} onChange={(event) => setDraftField("customStart", event.target.value)} /><input className="input input-bordered input-sm" type="date" value={draft.customEnd} onChange={(event) => setDraftField("customEnd", event.target.value)} /></> : null}
        </div>
        <div className="flex flex-wrap gap-2 mt-4"><button className="btn btn-sm btn-primary" onClick={applyFilters}><Filter className="w-4 h-4" /> Aplicar filtros</button><button className="btn btn-sm btn-ghost" onClick={resetFilters}>Restablecer</button></div>
      </Panel>

      {error ? <div className="alert alert-error"><span>{error}</span></div> : null}
      {loading && !data ? <div className="flex items-center justify-center h-64"><span className="loading loading-spinner loading-lg" /></div> : null}

      {data ? (
        <>
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-6">
            <MetricCard icon={Users} label="Contactos del período" value={metrics.contactsInPeriod || 0} detail={`${metrics.contactsReceived || 0} nuevos · ${metrics.returningContacts || 0} regresaron`} />
            <MetricCard icon={MessageCircle} label="Mensajes entrantes" value={metrics.inboundMessages || 0} detail={`${metrics.uniqueContacts || 0} teléfonos únicos`} />
            <MetricCard icon={CheckCircle2} label="Atendidos" value={metrics.attended || 0} detail={`${formatPercent(metrics.attentionRate)} de atención`} tone="success" />
            <MetricCard icon={AlertTriangle} label="Pendientes" value={metrics.pending || 0} detail={`${metrics.withoutResponse || 0} sin respuesta`} tone="warning" />
            <MetricCard icon={ShoppingCart} label="Vendidos" value={metrics.sold || 0} detail={`${formatPercent(metrics.conversionRate)} conversión`} tone="success" />
            <MetricCard icon={Clock3} label="Respuesta promedio" value={formatDuration(metrics.responseAverageSeconds)} detail={`${metrics.responseSamples || 0} tiempos confirmados`} tone="accent" />
          </section>

          <AdminChannelPerformance channelMetrics={data.channelMetrics} scope={data?.operation?.scope || filters.scope} />

          <Panel title="Chatbot comercial" subtitle="Transferencias y tiempos hasta la primera respuesta humana confirmada; las respuestas automáticas no cuentan como atención humana.">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
              <MetricCard icon={MessageCircle} label="Contactos con bot" value={metrics.chatbot?.contacts || 0} detail={`${metrics.chatbot?.formsCompleted || 0} formularios completos`} />
              <MetricCard icon={Users} label="Transferencias" value={metrics.chatbot?.transfers || 0} detail={`${metrics.chatbot?.earlyHumanRequests || 0} anticipadas`} tone="warning" />
              <MetricCard icon={AlertTriangle} label="Sin respuesta humana" value={metrics.chatbot?.pendingHuman || 0} detail={`${metrics.chatbot?.failures || 0} por límite/error`} tone="warning" />
              <MetricCard icon={Clock3} label="Tiempo a humano" value={formatDuration(metrics.chatbot?.averageTimeToHumanSeconds)} detail={`${metrics.chatbot?.responseSamples || 0} muestras`} tone="accent" />
              <MetricCard icon={ShoppingCart} label="Vendidos con bot" value={metrics.chatbot?.sold || 0} detail={`${formatPercent(metrics.chatbot?.conversionRate)} conversión`} tone="success" />
              <MetricCard icon={AlertTriangle} label="Abandono estimado" value={metrics.chatbot?.abandoned || 0} detail="Sin actividad por 24 h" />
            </div>
            <div className="mt-4"><BarList rows={data.breakdowns?.chatbotAbandonmentQuestion} total={metrics.chatbot?.abandoned || 0} /></div>
            <div className="mt-4 grid gap-4 lg:grid-cols-2"><div><h4 className="mb-2 text-sm font-semibold">Transferencias por motivo</h4><BarList rows={data.breakdowns?.chatbotTransferReason} total={metrics.chatbot?.transfers || 0} /></div><div><h4 className="mb-2 text-sm font-semibold">Transferencias por responsable</h4><BarList rows={data.breakdowns?.chatbotResponsibleSeller} total={metrics.chatbot?.transfers || 0} /></div></div>
          </Panel>

          <CrmExcelInsights data={data} filters={filters} onSelectContact={setSelectedId} />

          {filters.scope === "current" ? <MarketingPerformancePanel filters={filters} onSelectContact={setSelectedId} /> : <p className="rounded-xl border border-base-300 p-4 text-sm opacity-70">La publicidad actual se mide únicamente contra las oportunidades de la operación nueva, no contra el archivo histórico.</p>}

          <div className="grid gap-4 xl:grid-cols-2">
            <Panel title="Indicadores operativos del CRM existente" subtitle="Recibidos, atendidos, seguimientos y contactos marcados vendido; no es un embudo de etapas acumuladas."><BarList rows={funnel} total={metrics.contactsInPeriod || 0} /><div className="grid grid-cols-3 gap-2 mt-5 text-center"><div className="p-3 rounded-xl bg-base-200"><div className="text-xl font-bold">{metrics.noAnswer || 0}</div><div className="text-xs opacity-60">No contestó</div></div><div className="p-3 rounded-xl bg-base-200"><div className="text-xl font-bold">{metrics.noInterest || 0}</div><div className="text-xs opacity-60">No interesa</div></div><div className="p-3 rounded-xl bg-base-200"><div className="text-xl font-bold">{metrics.wrongNumber || 0}</div><div className="text-xs opacity-60">Número incorrecto</div></div></div></Panel>
            <Panel title="Tiempos de respuesta" subtitle="Solo respuestas verificadas por webhook o Cloud API."><div className="grid grid-cols-3 gap-2 mb-5 text-center"><div className="p-3 rounded-xl bg-base-200"><div className="font-bold">{formatDuration(metrics.responseMedianSeconds)}</div><div className="text-xs opacity-60">Mediana</div></div><div className="p-3 rounded-xl bg-base-200"><div className="font-bold">{formatDuration(metrics.responseMaxSeconds)}</div><div className="text-xs opacity-60">Máximo</div></div><div className="p-3 rounded-xl bg-base-200"><div className="font-bold">{formatPercent(metrics.responseUnder15Percent)}</div><div className="text-xs opacity-60">&lt; 15 min</div></div></div><BarList rows={responseDistribution} total={metrics.responseSamples || 0} /><div className="grid grid-cols-3 gap-2 mt-5 text-xs text-center"><div>WhatsApp Business<br /><b>{metrics.responseSources?.whatsappBusiness || 0}</b></div><div>Cloud API<br /><b>{metrics.responseSources?.cloudApi || 0}</b></div><div>Manuales<br /><b>{metrics.responseSources?.manual || 0}</b></div></div></Panel>
          </div>

          <Panel title="Rendimiento de vendedores" subtitle="Cartera, atención, seguimientos, ventas y velocidad confirmada.">
            <div className="overflow-x-auto"><table className="table table-sm"><thead><tr><th>Vendedor</th><th>Leads</th><th>Recurrentes</th><th>Calificados</th><th>Presupuestos</th><th>Vendidos</th><th>Perdidos</th><th>Fantasmas</th><th>Congelados</th><th>Conversión</th><th>1ª respuesta</th><th>&lt;15 min</th><th></th></tr></thead><tbody>{data.vendorPerformance?.map((vendor) => <tr key={vendor.key}><td><div className="font-semibold">{vendor.name}</div><div className="text-xs opacity-60">{vendor.email}</div></td><td>{vendor.newContacts}</td><td>{vendor.recurring}</td><td>{vendor.qualified}</td><td>{vendor.budgets}</td><td>{vendor.sold}</td><td>{vendor.lost}</td><td>{vendor.ghosts}</td><td>{vendor.frozen}</td><td>{formatPercent(vendor.conversionRate)}</td><td>{formatDuration(vendor.averageResponseSeconds)}</td><td>{formatPercent(vendor.under15Percent)}</td><td><button className="btn btn-xs btn-outline" onClick={() => focusSeller(vendor.uid || vendor.email)}>Ver detalle</button></td></tr>)}</tbody></table></div>
          </Panel>

          <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-4">
            <Panel title="Estados" subtitle="Distribución actual."><BarList rows={data.breakdowns?.status} total={metrics.contactsInPeriod || 0} formatter={statusLabel} /></Panel>
            <Panel title="Origen de leads" subtitle="Datos disponibles en referral/webhook."><BarList rows={data.breakdowns?.source} total={metrics.contactsInPeriod || 0} /></Panel>
            <Panel title="Zonas operativas (WABA)" subtitle="Equipo o número receptor, no ubicación del cliente."><BarList rows={data.breakdowns?.zone} total={metrics.contactsInPeriod || 0} /></Panel>
            <Panel title="Etiquetas" subtitle="Etiquetas más utilizadas."><BarList rows={data.breakdowns?.labels} /></Panel>
          </div>

          <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-4">
            <Panel title="Ventas por zona" subtitle="Solo contactos marcados como vendidos."><BarList rows={data.breakdowns?.salesByZone} total={metrics.sold || 0} /></Panel>
            <Panel title="Ventas por origen" subtitle="Solo datos realmente disponibles."><BarList rows={data.breakdowns?.salesBySource} total={metrics.sold || 0} /></Panel>
            <Panel title="Ventas por campaña" subtitle="Campaña o publicación informada por Meta."><BarList rows={data.breakdowns?.salesByCampaign} total={metrics.sold || 0} /></Panel>
            <Panel title="Ventas por etiqueta" subtitle="Una venta puede aparecer en más de una etiqueta."><BarList rows={data.breakdowns?.salesByLabel} /></Panel>
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <Panel title="Seguimientos" subtitle={`${metrics.followUp || 0} pendientes · ${metrics.overdueFollowUp || 0} vencidos · ${metrics.completedFollowUp || 0} completados en eventos`}><div className="space-y-2">{data.contacts?.filter((contact) => contact.followUpAt && !contact.followUpCompleted).slice(0, 12).map((contact) => <button className="flex items-center justify-between w-full gap-3 p-3 text-left border rounded-xl border-base-300 hover:bg-base-200" key={contact.id} onClick={() => setSelectedId(contact.id)}><span className="min-w-0"><span className="block font-medium truncate">{contact.name}</span><span className="text-xs opacity-60">{contact.assignedToName || contact.assignedToEmail || "Sin asignar"}</span></span><span className={new Date(contact.followUpAt).getTime() < Date.now() ? "text-error font-semibold text-xs" : "text-xs"}>{formatDateTime(contact.followUpAt)}</span></button>)}</div></Panel>
            <Panel title="Contactos críticos" subtitle="Sin asignar, seguimientos vencidos o más de una hora sin respuesta."><div className="space-y-2">{data.criticalContacts?.slice(0, 12).map((contact) => <button className="flex items-center justify-between w-full gap-3 p-3 text-left border rounded-xl border-error/20 bg-error/5 hover:bg-error/10" key={contact.id} onClick={() => setSelectedId(contact.id)}><span className="min-w-0"><span className="block font-medium truncate">{contact.name}</span><span className="text-xs opacity-60">{contact.phone} · {contact.zone}</span></span><span className={`badge badge-sm ${CRM_STATUS_TONES[contact.gestionStatus] || "badge-ghost"}`}>{statusLabel(contact.gestionStatus)}</span></button>)}</div></Panel>
          </div>

          <Panel title="Actividad reciente" subtitle="Auditoría nueva desde la activación de Gestión CRM.">
            <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">{data.recentActivity?.slice(0, 18).map((event) => <button className="p-3 text-left border rounded-xl border-base-300 hover:bg-base-200" key={event.id} onClick={() => event.conversationId && setSelectedId(event.conversationId)}><div className="flex items-center justify-between gap-2"><span className="text-sm font-medium">{EVENT_LABELS[event.type] || event.type}</span><Activity className="w-4 h-4 opacity-40" /></div><div className="mt-1 text-xs opacity-60">{event.sellerEmail || event.actorEmail || "Sistema"}</div><div className="mt-1 text-xs opacity-60">{formatDateTime(event.occurredAt || event.createdAt)}</div></button>)}</div>
          </Panel>

          <Panel title="Contactos" subtitle={`${data.contacts?.length || 0} filas del mismo conjunto filtrado.`}>
            <div className="overflow-x-auto max-h-[560px]"><table className="table table-sm table-pin-rows"><thead><tr><th>Contacto</th><th>Vendedor</th><th>Zona operativa</th><th>Zona cliente</th><th>Estado</th><th>Última actividad</th><th>Origen</th><th>Seguimiento</th><th></th></tr></thead><tbody>{data.contacts?.map((contact) => <tr key={contact.id}><td><div className="font-semibold">{contact.name}</div><div className="text-xs opacity-60">{contact.phone}</div></td><td>{contact.assignedToName || contact.assignedToEmail || "Sin asignar"}</td><td>{contact.zone}</td><td>{contact.crmCustomerZone || "Sin identificar"}</td><td><span className={`badge badge-sm ${CRM_STATUS_TONES[contact.gestionStatus] || "badge-ghost"}`}>{statusLabel(contact.gestionStatus)}</span></td><td>{formatDateTime(contact.lastInboundAt || contact.lastMessageAt)}</td><td>{contact.source || "—"}</td><td>{formatDateTime(contact.followUpAt)}</td><td><button className="btn btn-xs btn-primary" onClick={() => setSelectedId(contact.id)}>Detalle</button></td></tr>)}</tbody></table></div>
          </Panel>

          <div className="flex items-start gap-3 p-4 text-xs border rounded-2xl border-base-300 bg-base-100 opacity-75"><BarChart3 className="w-5 h-5 shrink-0" /><p>{data.coverage?.note} Los tiempos manuales se excluyen del promedio, mediana, máximo y distribución.</p></div>
        </>
      ) : null}

      {selectedId ? <CrmContactDetail conversationId={selectedId} isAdmin vendors={options.vendors || []} onClose={() => setSelectedId("")} onChanged={load} /> : null}
    </div>
  );
}
