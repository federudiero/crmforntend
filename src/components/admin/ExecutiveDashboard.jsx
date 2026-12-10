import { createElement, useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BadgeDollarSign,
  CheckCircle2,
  Clock3,
  MessageCircle,
  RefreshCw,
  ShoppingCart,
  Smartphone,
  Target,
  TrendingUp,
  Users,
} from "lucide-react";
import { periodRange } from "../../lib/crmManagement.js";
import { getCrmDashboard, getMarketingDashboard } from "../../services/crmManagement.js";
import OrderStatisticsPanel from "../orders/OrderStatisticsPanel.jsx";

const INITIAL_PERIOD = { period: "30d", customStart: "", customEnd: "" };
const integer = (value) => Number(value || 0).toLocaleString("es-AR");

function CurrencyTotals({ rows = [], fallback = "Sin importe confirmado" }) {
  if (!rows.length) return fallback;
  return rows.map(({ currency, amount }) => new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(Number(amount || 0))).join(" · ");
}

function Kpi({ icon: Icon, label, value, detail, tone = "primary" }) {
  const tones = {
    primary: "bg-primary/10 text-primary",
    success: "bg-success/10 text-success",
    warning: "bg-warning/10 text-warning",
  };
  return (
    <article className="rounded-2xl border border-base-300 bg-base-100 p-4 shadow-sm md:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide opacity-60">{label}</p>
          <p className="mt-2 text-2xl font-bold tabular-nums md:text-3xl">{value}</p>
        </div>
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${tones[tone] || tones.primary}`}>{createElement(Icon, { className: "h-5 w-5" })}</span>
      </div>
      {detail ? <p className="mt-2 text-xs opacity-60">{detail}</p> : null}
    </article>
  );
}

function Funnel({ rows }) {
  const max = Math.max(1, ...rows.map((row) => Number(row.value || 0)));
  return (
    <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
      {rows.map((row, index) => (
        <div key={row.label} className="relative overflow-hidden rounded-xl border border-base-300 bg-base-100 p-3">
          <div className="absolute inset-y-0 left-0 bg-primary/10" style={{ width: `${(Number(row.value || 0) / max) * 100}%` }} />
          <div className="relative">
            <p className="text-xs opacity-60">{index + 1}. {row.label}</p>
            <p className="mt-1 text-xl font-bold tabular-nums">{integer(row.value)}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function ExecutiveDashboard({ onNavigate }) {
  const [draft, setDraft] = useState(INITIAL_PERIOD);
  const [filters, setFilters] = useState(INITIAL_PERIOD);
  const [crm, setCrm] = useState(null);
  const [marketing, setMarketing] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    const range = periodRange(filters.period, filters.customStart, filters.customEnd);
    const requestFilters = { ...filters, ...range, scope: "current" };
    const [crmResult, marketingResult] = await Promise.allSettled([
      getCrmDashboard(requestFilters),
      getMarketingDashboard(requestFilters),
    ]);
    if (crmResult.status === "fulfilled") setCrm(crmResult.value);
    else setError(crmResult.reason?.message || "No se pudo cargar el resumen comercial.");
    if (marketingResult.status === "fulfilled") setMarketing(marketingResult.value);
    else setMarketing(null);
    setLoading(false);
  }, [filters]);

  useEffect(() => { refresh(); }, [refresh]);

  const metrics = crm?.metrics || {};
  const analytics = crm?.excelAnalytics || {};
  const contacts = crm?.contacts || [];
  const pendingCoordination = contacts.filter((contact) => contact.chatbotOrderConfirmed && !contact.sold).length;
  const humanRequests = contacts.filter((contact) => contact.chatbotTransferredAt && !contact.firstSellerResponseAt).length;
  const funnel = useMemo(() => [
    { label: "Consulta", value: metrics.consultationsReceived ?? metrics.contactsInPeriod ?? 0 },
    { label: "Calificación", value: analytics.qualified || 0 },
    { label: "Presupuesto", value: analytics.budgets?.count || 0 },
    { label: "Pedido", value: metrics.chatbot?.ordersConfirmedByCustomer || 0 },
    { label: "Venta cerrada", value: metrics.sold || 0 },
  ], [analytics.budgets?.count, analytics.qualified, metrics.chatbot?.ordersConfirmedByCustomer, metrics.consultationsReceived, metrics.contactsInPeriod, metrics.sold]);
  const marketingMetrics = marketing?.metrics || {};
  const channelMetrics = crm?.channelMetrics;
  const conversionValue = metrics.contactsInPeriod ? `${Number(metrics.conversionRate || 0).toFixed(1)}%` : "Sin base";

  return (
    <div className="space-y-6" data-testid="executive-dashboard">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Inicio</p>
          <h2 className="mt-1 text-2xl font-bold md:text-3xl">Resumen general del negocio</h2>
          <p className="mt-1 text-sm opacity-65">Operación nueva, pedidos, ventas y atención prioritaria.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="Período del dashboard" value={draft.period} onChange={(event) => setDraft((current) => ({ ...current, period: event.target.value }))} className="select select-bordered select-sm">
            <option value="today">Hoy</option><option value="yesterday">Ayer</option><option value="7d">Últimos 7 días</option><option value="month">Mes actual</option><option value="30d">Últimos 30 días</option><option value="custom">Rango personalizado</option>
          </select>
          {draft.period === "custom" ? <><input aria-label="Desde" className="input input-bordered input-sm" type="date" value={draft.customStart} onChange={(event) => setDraft((current) => ({ ...current, customStart: event.target.value }))} /><input aria-label="Hasta" className="input input-bordered input-sm" type="date" value={draft.customEnd} onChange={(event) => setDraft((current) => ({ ...current, customEnd: event.target.value }))} /></> : null}
          <button type="button" className="btn btn-sm btn-primary" onClick={() => setFilters({ ...draft })}>Aplicar</button>
          <button type="button" className="btn btn-sm btn-outline" onClick={refresh} disabled={loading} aria-label="Actualizar dashboard"><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /></button>
        </div>
      </header>

      {error ? <div role="alert" className="alert alert-error"><span>{error}</span></div> : null}
      {crm && !crm.operation?.operationalConfigured ? <div role="status" className="alert alert-warning text-sm"><AlertTriangle className="h-4 w-4" /><span>La operación nueva todavía requiere configurar CRM_OPERATION_START_AT. El histórico permanece excluido.</span></div> : null}

      <section aria-label="Indicadores principales" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        <Kpi icon={MessageCircle} label="Consultas recibidas" value={loading && !crm ? "…" : integer(metrics.inboundMessages)} detail={`${integer(metrics.uniqueContacts)} teléfonos únicos`} />
        <Kpi icon={Users} label="Oportunidades" value={loading && !crm ? "…" : integer(metrics.contactsInPeriod)} detail={`${integer(metrics.contactsReceived)} nuevas · ${integer(metrics.returningContacts)} recurrentes`} />
        <Kpi icon={ShoppingCart} label="Pedidos confirmados" value={loading && !crm ? "…" : integer(metrics.chatbot?.ordersConfirmedByCustomer)} detail="Confirmados por el cliente; no equivalen a venta" />
        <Kpi icon={CheckCircle2} label="Ventas comerciales" value={loading && !crm ? "…" : integer(metrics.sold)} detail="Oportunidades marcadas como vendidas" tone="success" />
        <Kpi icon={BadgeDollarSign} label="Facturación confirmada" value={loading && !crm ? "…" : <CurrencyTotals rows={analytics.confirmedRevenue?.byCurrency} />} detail={`${integer(analytics.confirmedRevenue?.count)} oportunidades con importe`} tone="success" />
        <Kpi icon={TrendingUp} label="Conversión comercial" value={loading && !crm ? "…" : conversionValue} detail={metrics.contactsInPeriod ? "Ventas cerradas / oportunidades gestionables" : "Sin denominador disponible"} tone="success" />
      </section>

      <OrderStatisticsPanel orders={metrics.orders} />

      {!loading && crm && !metrics.contactsInPeriod ? <div className="rounded-2xl border border-dashed border-base-300 bg-base-100 p-8 text-center"><MessageCircle className="mx-auto h-8 w-8 opacity-40" /><p className="mt-3 font-medium">Todavía no se registraron consultas en la operación nueva.</p><p className="mt-1 text-sm opacity-60">Probá otro período o verificá la fecha de inicio operativa.</p></div> : null}

      <section className="rounded-2xl border border-base-300 bg-base-100 p-4 shadow-sm md:p-5">
        <div className="mb-4"><h3 className="font-semibold">Embudo comercial</h3><p className="mt-1 text-xs opacity-60">Las etapas se muestran por separado; un pedido confirmado no se contabiliza automáticamente como venta.</p></div>
        <Funnel rows={funnel} />
      </section>

      <section className="rounded-2xl border border-base-300 bg-base-100 p-4 shadow-sm md:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-semibold">Rendimiento de canales</h3><p className="mt-1 text-xs opacity-60">Oportunidades de la operación nueva, separadas por número receptor verificado.</p></div><button type="button" className="btn btn-xs btn-ghost" onClick={() => onNavigate?.("conversations")}>Ver conversaciones</button></div>
        {!channelMetrics?.centralConfigured && !channelMetrics?.individualConfigured ? <div className="mt-4 rounded-xl border border-dashed border-base-300 p-4 text-sm">No hay un chat central configurado ni números individuales verificados. No se muestran estimaciones.</div> : <div className="mt-4 grid gap-3 lg:grid-cols-2">
          {[
            { label: "Chat central · Cloud API", icon: MessageCircle, available: channelMetrics.centralConfigured, data: channelMetrics.central, detail: `${integer(channelMetrics.central?.ordersConfirmedByCustomer)} pedidos confirmados` },
            { label: "WhatsApp Business vendedores", icon: Smartphone, available: channelMetrics.individualConfigured, data: channelMetrics.individual, detail: `${integer(channelMetrics.individualByPhone?.length)} números registrados` },
          ].map(({ label, icon: Icon, available, data: item, detail }) => <article key={label} className="rounded-xl bg-base-200 p-4"><div className="flex items-center gap-2 font-semibold">{createElement(Icon, { className: "h-4 w-4 text-primary" })}{label}</div>{available ? <><div className="mt-3 grid grid-cols-3 gap-2 text-sm"><div><span className="block text-xs opacity-60">Oportunidades</span><strong className="text-xl">{integer(item?.opportunities)}</strong></div><div><span className="block text-xs opacity-60">Respondidas</span><strong className="text-xl">{integer(item?.verifiedResponses)}</strong></div><div><span className="block text-xs opacity-60">Vendidas</span><strong className="text-xl">{integer(item?.sold)}</strong></div></div><p className="mt-2 text-xs opacity-60">{detail}</p></> : <p className="mt-3 text-sm opacity-60">Canal no configurado · métricas no disponibles</p>}</article>)}
        </div>}
      </section>

      <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
        <section className="rounded-2xl border border-base-300 bg-base-100 p-4 shadow-sm md:p-5">
          <div className="flex items-start justify-between gap-3"><div><h3 className="font-semibold">Atención prioritaria</h3><p className="mt-1 text-xs opacity-60">Pendientes reales que requieren acción comercial.</p></div><button type="button" className="btn btn-xs btn-ghost" onClick={() => onNavigate?.("commercial-leads")}>Ver gestión</button></div>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <button type="button" onClick={() => onNavigate?.("commercial-leads")} className="flex items-center justify-between rounded-xl bg-base-200 p-3 text-left"><span className="flex items-center gap-2 text-sm"><Users className="h-4 w-4 text-warning" /> Contactos pendientes</span><strong>{integer(metrics.pending)}</strong></button>
            <button type="button" onClick={() => onNavigate?.("orders")} className="flex items-center justify-between rounded-xl bg-base-200 p-3 text-left"><span className="flex items-center gap-2 text-sm"><ShoppingCart className="h-4 w-4 text-warning" /> Pedidos por coordinar</span><strong>{integer(pendingCoordination)}</strong></button>
            <button type="button" onClick={() => onNavigate?.("conversations")} className="flex items-center justify-between rounded-xl bg-base-200 p-3 text-left"><span className="flex items-center gap-2 text-sm"><MessageCircle className="h-4 w-4 text-warning" /> Solicitudes de asesor</span><strong>{integer(humanRequests)}</strong></button>
            <button type="button" onClick={() => onNavigate?.("commercial-analysis")} className="flex items-center justify-between rounded-xl bg-base-200 p-3 text-left"><span className="flex items-center gap-2 text-sm"><Clock3 className="h-4 w-4 text-error" /> Seguimientos vencidos</span><strong>{integer(metrics.overdueFollowUp)}</strong></button>
          </div>
        </section>

        <section className="rounded-2xl border border-base-300 bg-base-100 p-4 shadow-sm md:p-5">
          <div className="flex items-start justify-between gap-3"><div><h3 className="font-semibold">Publicidad</h3><p className="mt-1 text-xs opacity-60">Resumen verificable; el detalle está en Publicidad.</p></div><button type="button" className="btn btn-xs btn-ghost" onClick={() => onNavigate?.("marketing")}>Ver detalle</button></div>
          {!marketing?.meta?.configured ? <div className="mt-4 rounded-xl border border-dashed border-base-300 p-4 text-sm"><Target className="mb-2 h-5 w-5 text-primary" /><p className="font-medium">Conectá la cuenta publicitaria para consultar inversión y rendimiento.</p></div> : <div className="mt-4 grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-base-200 p-3"><span className="text-xs opacity-60">Inversión</span><strong className="mt-1 block text-sm"><CurrencyTotals rows={marketingMetrics.spendByCurrency} fallback="No disponible" /></strong></div>
            <div className="rounded-xl bg-base-200 p-3"><span className="text-xs opacity-60">Contactos atribuibles</span><strong className="mt-1 block text-xl">{integer(marketingMetrics.attributedLeads)}</strong></div>
            <div className="rounded-xl bg-base-200 p-3"><span className="text-xs opacity-60">Costo por contacto</span><strong className="mt-1 block text-sm">{marketingMetrics.costPerLead == null || !marketingMetrics.monetaryCurrency ? "No disponible" : new Intl.NumberFormat("es-AR", { style: "currency", currency: marketingMetrics.monetaryCurrency }).format(marketingMetrics.costPerLead)}</strong></div>
            <div className="rounded-xl bg-base-200 p-3"><span className="text-xs opacity-60">Ventas atribuidas</span><strong className="mt-1 block text-xl">{integer(marketingMetrics.chatbot?.sales)}</strong></div>
          </div>}
        </section>
      </div>
    </div>
  );
}
