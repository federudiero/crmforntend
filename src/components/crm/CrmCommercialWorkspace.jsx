import { createElement, useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Clock3,
  Filter,
  RefreshCw,
  ShoppingCart,
  Users,
} from "lucide-react";
import { getCrmDashboard } from "../../services/crmManagement.js";
import {
  CRM_STATUS_TONES,
  formatDateTime,
  formatDuration,
  formatPercent,
  periodRange,
  statusLabel,
} from "../../lib/crmManagement.js";
import CrmContactDetail from "./CrmContactDetail.jsx";

const DEFAULT_FILTERS = {
  period: "30d",
  customStart: "",
  customEnd: "",
  seller: "all",
  customerZone: "all",
  waba: "all",
  campaign: "all",
};

const VIEW_COPY = {
  leads: {
    eyebrow: "Gestión comercial",
    title: "Leads y seguimiento",
    description: "Oportunidades de la operación nueva con su clasificación, etapa y próxima acción.",
  },
  analysis: {
    eyebrow: "Gestión comercial",
    title: "Análisis comercial",
    description: "Embudo, calidad, resultados y evolución calculados por el backend del CRM.",
  },
  vendors: {
    eyebrow: "Equipo comercial",
    title: "Rendimiento de vendedores",
    description: "Cartera, atención, seguimiento y conversión por responsable.",
  },
  historical: {
    eyebrow: "Archivo administrativo",
    title: "Histórico del CRM",
    description: "Registros anteriores al inicio de la operación nueva. Esta vista es de consulta.",
  },
};

function Panel({ title, description, children }) {
  return (
    <section className="rounded-2xl border border-base-300 bg-base-100 p-4 shadow-sm md:p-5">
      <div className="mb-4">
        <h3 className="font-semibold">{title}</h3>
        {description ? <p className="mt-1 text-xs opacity-60">{description}</p> : null}
      </div>
      {children}
    </section>
  );
}

function Metric({ label, value, detail, icon: Icon, tone = "primary" }) {
  const tones = {
    primary: "bg-primary/10 text-primary",
    success: "bg-success/10 text-success",
    warning: "bg-warning/10 text-warning",
  };
  return (
    <article className="rounded-2xl border border-base-300 bg-base-100 p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide opacity-60">{label}</p>
          <p className="mt-2 text-2xl font-bold tabular-nums">{value}</p>
        </div>
        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${tones[tone] || tones.primary}`}>
          {createElement(Icon, { className: "h-4 w-4" })}
        </span>
      </div>
      {detail ? <p className="mt-2 text-xs opacity-60">{detail}</p> : null}
    </article>
  );
}

function CurrencyTotals({ rows = [] }) {
  if (!rows.length) return "Sin importe confirmado";
  return rows.map(({ currency, amount }) => new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(Number(amount || 0))).join(" · ");
}

function ProgressRows({ rows = [], empty = "Sin datos para el período." }) {
  const max = Math.max(1, ...rows.map((row) => Number(row.value || 0)));
  if (!rows.length) return <p className="text-sm opacity-60">{empty}</p>;
  return (
    <div className="space-y-3">
      {rows.map((row) => (
        <div key={row.label}>
          <div className="mb-1 flex justify-between gap-3 text-xs">
            <span>{row.label}</span><strong className="tabular-nums">{row.value || 0}</strong>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-base-200">
            <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(row.value ? 4 : 0, (Number(row.value || 0) / max) * 100)}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function CrmCommercialWorkspace({ view = "leads" }) {
  const isHistorical = view === "historical";
  const initialFilters = useMemo(() => ({ ...DEFAULT_FILTERS, scope: isHistorical ? "historical" : "current" }), [isHistorical]);
  const [draft, setDraft] = useState(initialFilters);
  const [filters, setFilters] = useState(initialFilters);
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
    } catch (cause) {
      setError(cause?.message || "No se pudo cargar la gestión comercial.");
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => { load(); }, [load]);

  const copy = VIEW_COPY[view] || VIEW_COPY.leads;
  const metrics = data?.metrics || {};
  const analytics = data?.excelAnalytics || {};
  const options = data?.options || {};
  const contacts = data?.contacts || [];
  const activeFollowUps = contacts.filter((contact) => contact.followUpAt && !contact.followUpCompleted);
  const stages = (analytics.stages || []).map((row) => ({ label: row.key, value: row.reached ?? 0, exact: row.exact ?? 0 }));
  const outcomes = (analytics.outcome || []).map((row) => ({ label: row.key, value: row.count || 0 }));
  const unqualifiedReasons = (analytics.unqualifiedReasons || []).map((row) => ({ label: row.key, value: row.count || 0 }));
  const outcomeReasons = (analytics.outcomeReasons || []).map((row) => ({ label: row.key, value: row.count || 0 }));
  const customerZones = (data?.breakdowns?.customerZone || []).map((row) => ({ label: row.key, value: row.uniqueNumbers || 0 }));
  const funnel = [
    { label: "Consultas recibidas", value: metrics.consultationsReceived ?? metrics.contactsInPeriod ?? 0 },
    { label: "Calificados", value: analytics.qualified || 0 },
    { label: "Presupuestos", value: analytics.budgets?.count || 0 },
    { label: "Pedidos confirmados", value: metrics.chatbot?.ordersConfirmedByCustomer || 0 },
    { label: "Ventas cerradas", value: metrics.sold || 0 },
  ];
  const classification = [
    { label: "Calificados", value: analytics.qualified || 0 },
    { label: "No calificados", value: analytics.unqualified || 0 },
    { label: "Sin calificar", value: analytics.unclassified || 0 },
  ];

  const updateDraft = (key, value) => setDraft((current) => ({ ...current, [key]: value }));

  return (
    <div className="space-y-5" data-testid={`commercial-${view}`}>
      <header className="rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/10 via-base-100 to-accent/10 p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{copy.eyebrow}</p>
            <h2 className="mt-2 text-2xl font-bold md:text-3xl">{copy.title}</h2>
            <p className="mt-2 max-w-3xl text-sm opacity-70">{copy.description}</p>
          </div>
          <button type="button" className="btn btn-sm btn-outline" onClick={load} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Actualizar
          </button>
        </div>
      </header>

      <div className={`rounded-2xl border p-4 text-sm ${isHistorical ? "border-warning/40 bg-warning/10" : "border-primary/30 bg-primary/10"}`} role="status">
        <strong>{isHistorical ? "Histórico — solo consulta administrativa" : "Operación nueva"}</strong>
        <p className="mt-1 opacity-75">{data?.operation?.note || "Verificando el corte operativo…"}</p>
        {!isHistorical && data && !data.operation?.operationalConfigured ? <p className="mt-2 font-medium text-warning">Configurá CRM_OPERATION_START_AT en el backend para habilitar la medición de la operación nueva.</p> : null}
      </div>

      <Panel title="Filtros" description="Se aplican al mismo conjunto de datos que utiliza el backend para métricas y contactos.">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
          <select className="select select-bordered select-sm" aria-label="Período" value={draft.period} onChange={(event) => updateDraft("period", event.target.value)}>
            <option value="today">Hoy</option><option value="yesterday">Ayer</option><option value="7d">Últimos 7 días</option><option value="month">Mes actual</option><option value="30d">Últimos 30 días</option><option value="all">Todas las fechas</option><option value="custom">Rango personalizado</option>
          </select>
          <select className="select select-bordered select-sm" aria-label="Vendedor" value={draft.seller} onChange={(event) => updateDraft("seller", event.target.value)}>
            <option value="all">Todos los vendedores</option>{options.vendors?.map((vendor) => <option key={vendor.uid || vendor.email} value={vendor.uid || vendor.email}>{vendor.name || vendor.email}</option>)}
          </select>
          <select className="select select-bordered select-sm" aria-label="Provincia o localidad" value={draft.customerZone} onChange={(event) => updateDraft("customerZone", event.target.value)}>
            <option value="all">Todas las localidades</option><option value="Sin identificar">Sin identificar</option>{options.customerZones?.map((zone) => <option key={zone} value={zone}>{zone}</option>)}
          </select>
          <select className="select select-bordered select-sm" aria-label="Número empresarial" value={draft.waba} onChange={(event) => updateDraft("waba", event.target.value)}>
            <option value="all">Todos los números</option>{options.wabaNumbers?.map((phoneId) => <option key={phoneId} value={phoneId}>{phoneId}</option>)}
          </select>
          {view === "analysis" ? <select className="select select-bordered select-sm" aria-label="Campaña" value={draft.campaign} onChange={(event) => updateDraft("campaign", event.target.value)}><option value="all">Todas las campañas</option>{options.campaigns?.map((campaign) => <option key={campaign} value={campaign}>{campaign}</option>)}</select> : null}
          {draft.period === "custom" ? <><input className="input input-bordered input-sm" aria-label="Fecha desde" type="date" value={draft.customStart} onChange={(event) => updateDraft("customStart", event.target.value)} /><input className="input input-bordered input-sm" aria-label="Fecha hasta" type="date" value={draft.customEnd} onChange={(event) => updateDraft("customEnd", event.target.value)} /></> : null}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className="btn btn-sm btn-primary" onClick={() => setFilters({ ...draft })}><Filter className="h-4 w-4" /> Aplicar</button>
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => { setDraft(initialFilters); setFilters(initialFilters); }}>Restablecer</button>
        </div>
      </Panel>

      {error ? <div role="alert" className="alert alert-error"><span>{error}</span></div> : null}
      {loading && !data ? <div className="grid h-52 place-items-center"><span className="loading loading-spinner loading-lg" /></div> : null}

      {data && view === "analysis" ? <>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <Metric icon={Users} label="Consultas recibidas" value={metrics.consultationsReceived ?? metrics.contactsInPeriod ?? 0} detail={`${metrics.contactsReceived || 0} contactos nuevos`} />
          <Metric icon={CheckCircle2} label="Calificados" value={analytics.qualified || 0} detail={`${analytics.unqualified || 0} no calificados`} tone="success" />
          <Metric icon={ShoppingCart} label="Pedidos confirmados" value={metrics.chatbot?.ordersConfirmedByCustomer || 0} detail="Confirmados por el cliente" />
          <Metric icon={CheckCircle2} label="Ventas cerradas" value={metrics.sold || 0} detail={metrics.contactsInPeriod ? `${formatPercent((metrics.sold / metrics.contactsInPeriod) * 100)} sobre consultas` : "Sin base de conversión"} tone="success" />
          <Metric icon={BarChart3} label="Facturación confirmada" value={<CurrencyTotals rows={analytics.confirmedRevenue?.byCurrency} />} detail={`${analytics.confirmedRevenue?.count || 0} oportunidades con importe`} />
        </div>
        <div className="grid gap-4 xl:grid-cols-2">
          <Panel title="Embudo comercial" description="Cada etapa conserva la definición del backend; no se equiparan pedidos con ventas."><ProgressRows rows={funnel} /></Panel>
          <Panel title="Calificación de oportunidades" description="Clasificación comercial registrada en cada oportunidad."><ProgressRows rows={classification} /></Panel>
        </div>
        <div className="grid gap-4 xl:grid-cols-2">
          <Panel title="Etapas del proceso comercial" description="Alcanzaron la etapa: una oportunidad puede aparecer en varias etapas. No implica venta confirmada.">
            <ProgressRows rows={stages} empty="Todavía no hay etapas registradas." />
            {stages.length ? <p className="mt-3 text-xs opacity-60">{analytics.withoutStage || 0} oportunidades sin etapa registrada. La barra indica las que alcanzaron cada etapa, no solo las que permanecen en ella.</p> : null}
          </Panel>
          <Panel title="Resultados comerciales" description="Resultado registrado en la ficha, independiente del estado anterior del CRM.">
            <ProgressRows rows={outcomes} empty="Todavía no hay resultados comerciales registrados." />
          </Panel>
          <Panel title="Motivos de no calificación" description="Motivos indicados al clasificar una consulta como no calificada.">
            <ProgressRows rows={unqualifiedReasons} empty="Sin motivos registrados para el período." />
          </Panel>
          <Panel title="Motivos de pérdida o congelamiento" description="Motivos cargados manualmente por el vendedor.">
            <ProgressRows rows={outcomeReasons} empty="Sin motivos de pérdida registrados para el período." />
          </Panel>
          <Panel title="Consultas por localidad del cliente" description="Números únicos por localidad declarada; no corresponde a la zona operativa del WABA.">
            <ProgressRows rows={customerZones} empty="Sin localidades identificadas para el período." />
            <p className="mt-3 text-xs opacity-60">{data?.customerZoneSummary?.uniqueNumbers ?? 0} números únicos · {data?.customerZoneSummary?.withoutPhone ?? 0} registros sin teléfono. Las localidades en conflicto quedan por revisar.</p>
          </Panel>
          <Panel title="Seguimientos" description={`${metrics.followUp || 0} pendientes · ${metrics.overdueFollowUp || 0} vencidos. Se muestran hasta 10 de las oportunidades cargadas.`}>
            <div className="space-y-2">{activeFollowUps.slice(0, 10).map((contact) => <button type="button" className="flex w-full items-center justify-between gap-3 rounded-xl border border-base-300 p-3 text-left hover:bg-base-200" key={contact.id} onClick={() => setSelectedId(contact.id)}><span className="min-w-0"><strong className="block truncate">{contact.name || contact.phone}</strong><span className="text-xs opacity-60">{contact.assignedToName || "Sin vendedor asignado"}</span></span><span className="shrink-0 text-xs">{formatDateTime(contact.followUpAt)}</span></button>)}{!activeFollowUps.length ? <p className="text-sm opacity-60">No hay seguimientos pendientes para los filtros aplicados.</p> : null}</div>
          </Panel>
          <Panel title="Estados operativos" description="Estados del CRM anterior compatibles con la operación nueva; no equivalen a resultados comerciales.">
            <div className="grid grid-cols-3 gap-2 text-center"><div className="rounded-xl bg-base-200 p-3"><strong className="text-xl">{metrics.noAnswer || 0}</strong><span className="mt-1 block text-xs opacity-60">Sin respuesta</span></div><div className="rounded-xl bg-base-200 p-3"><strong className="text-xl">{metrics.noInterest || 0}</strong><span className="mt-1 block text-xs opacity-60">No interesa</span></div><div className="rounded-xl bg-base-200 p-3"><strong className="text-xl">{metrics.wrongNumber || 0}</strong><span className="mt-1 block text-xs opacity-60">Número incorrecto</span></div></div>
          </Panel>
        </div>
      </> : null}

      {data && view === "vendors" ? <>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Metric icon={Users} label="Vendedores con cartera" value={data.vendorPerformance?.length || 0} detail="Responsables incluidos en los filtros" />
          <Metric icon={AlertTriangle} label="Sin asignar" value={metrics.unassigned || 0} detail="Oportunidades sin responsable" tone="warning" />
          <Metric icon={Clock3} label="Seguimientos vencidos" value={metrics.overdueFollowUp || 0} detail="Requieren revisión" tone="warning" />
          <Metric icon={CheckCircle2} label="Ventas cerradas" value={metrics.sold || 0} detail="Dentro del conjunto filtrado" tone="success" />
        </div>
        <Panel title="Rendimiento por vendedor" description="Tiempos basados únicamente en respuestas confirmadas por el sistema.">
          <div className="overflow-x-auto"><table className="table table-sm"><thead><tr><th>Vendedor</th><th>Leads</th><th>Calificados</th><th>Presupuestos</th><th>Vendidos</th><th>Transferencias bot</th><th>Ventas bot</th><th>Seguimientos</th><th>Conversión</th><th>1ª respuesta</th></tr></thead><tbody>{data.vendorPerformance?.map((vendor) => <tr key={vendor.key}><td><strong>{vendor.name}</strong><div className="text-xs opacity-60">{vendor.email}</div></td><td>{vendor.newContacts}</td><td>{vendor.qualified}</td><td>{vendor.budgets}</td><td>{vendor.sold}</td><td>{vendor.chatbotTransfers || 0}</td><td>{vendor.chatbotSales || 0}</td><td>{vendor.followUp}</td><td>{vendor.assigned ? formatPercent(vendor.conversionRate) : "Sin base"}</td><td>{formatDuration(vendor.averageResponseSeconds)}</td></tr>)}{!data.vendorPerformance?.length ? <tr><td colSpan={10} className="py-8 text-center opacity-60">No hay vendedores con actividad para el período.</td></tr> : null}</tbody></table></div>
        </Panel>
      </> : null}

      {data && (view === "leads" || view === "historical") ? <Panel title={isHistorical ? "Contactos históricos" : "Oportunidades comerciales"} description={`${contacts.length} registros del conjunto filtrado. La edición continúa disponible únicamente desde la ficha autorizada.`}>
        {data?.coverage?.conversationsTruncated ? <p className="mb-3 text-xs font-semibold text-warning">Cobertura parcial: se alcanzó el límite de lectura del backend.</p> : null}
        {!isHistorical && contacts.length >= 500 ? <p className="mb-3 text-xs opacity-60">La tabla muestra hasta 500 oportunidades; los indicadores del panel se calculan desde los registros consultados por el backend.</p> : null}
        {!contacts.length ? <p className="py-8 text-center text-sm opacity-60">{isHistorical ? "No hay registros históricos para los filtros aplicados." : "Todavía no se registraron consultas en la operación nueva."}</p> : <div className="max-h-[650px] overflow-auto"><table className="table table-sm table-pin-rows"><thead><tr><th>Ingreso</th><th>Cliente</th><th>Número receptor</th><th>Vendedor</th><th>Procedencia</th><th>Calificación</th><th>Etapa</th><th>Presupuesto</th><th>Resultado</th><th>Seguimiento</th>{!isHistorical ? <th /> : null}</tr></thead><tbody>{contacts.map((contact) => <tr key={contact.id}><td className="whitespace-nowrap">{formatDateTime(contact.firstInboundAt || contact.createdAt)}</td><td><strong>{contact.name || "Sin nombre"}</strong><div className="text-xs opacity-60">{contact.phone || "Sin teléfono"}</div></td><td><div>{contact.wabaDisplay || contact.wabaPhoneId || "—"}</div><div className="text-xs opacity-60">{contact.zone || "Sin zona"}</div></td><td>{contact.assignedToName || contact.assignedToEmail || "Sin asignar"}</td><td>{contact.campaign || contact.source || "Sin atribución"}</td><td>{contact.crmQualification || "Sin calificar"}</td><td>{contact.crmStage || "Sin etapa"}</td><td>{contact.crmQuoteAmount == null ? "—" : `${contact.crmQuoteCurrency || ""} ${Number(contact.crmQuoteAmount).toLocaleString("es-AR")}`}</td><td><span className={`badge badge-sm ${CRM_STATUS_TONES[contact.gestionStatus] || "badge-ghost"}`}>{contact.crmOutcome || statusLabel(contact.gestionStatus)}</span></td><td>{formatDateTime(contact.followUpAt)}</td>{!isHistorical ? <td><button type="button" className="btn btn-xs btn-outline" onClick={() => setSelectedId(contact.id)}>Ficha</button></td> : null}</tr>)}</tbody></table></div>}
      </Panel> : null}

      {!isHistorical && selectedId ? <CrmContactDetail conversationId={selectedId} isAdmin vendors={options.vendors || []} onClose={() => setSelectedId("")} onChanged={load} /> : null}
    </div>
  );
}
