import { createElement, Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, BadgeDollarSign, BarChart3, Bot, CheckCircle2, Clock3, Eye, Megaphone, MousePointerClick, RefreshCw, Target, Users, XCircle } from "lucide-react";
import { getMarketingDashboard, processPendingMetaConversions, retryMetaPurchaseConversion } from "../../services/crmManagement.js";
import { formatDuration, formatPercent, periodRange } from "../../lib/crmManagement.js";

const integer = (value) => Number(value || 0).toLocaleString("es-AR");
const decimal = (value) => value === null || value === undefined ? "No disponible" : Number(value).toLocaleString("es-AR", { maximumFractionDigits: 2 });
const money = (value, currency) => value === null || value === undefined || !currency
  ? "No disponible"
  : new Intl.NumberFormat("es-AR", { style: "currency", currency, maximumFractionDigits: 2 }).format(Number(value));
const dateTime = (value) => value ? new Date(value).toLocaleString("es-AR") : "—";

const CONVERSION_STATUS = {
  sent: ["Enviada", "badge-success"],
  test_sent: ["Prueba recibida", "badge-info"],
  pending: ["Pendiente", "badge-warning"],
  retry_pending: ["Reintento pendiente", "badge-warning"],
  sending: ["Procesando", "badge-warning"],
  ready_disabled: ["Lista · flag apagado", "badge-ghost"],
  configuration_required: ["Falta configuración", "badge-warning"],
  failed: ["Fallida", "badge-error"],
  uncertain: ["Recepción incierta", "badge-warning"],
};

function Metric({ icon, label, value, detail }) {
  return <div className="p-4 border shadow-sm rounded-2xl border-base-300 bg-base-100">
    <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold tracking-wide uppercase opacity-60">{label}</p><p className="mt-2 text-2xl font-bold tabular-nums">{value}</p></div>{createElement(icon, { className: "w-5 h-5 text-primary" })}</div>
    {detail ? <p className="mt-2 text-xs opacity-60">{detail}</p> : null}
  </div>;
}

function CurrencyList({ rows = [] }) {
  return rows.length ? rows.map((row) => money(row.amount, row.currency)).join(" · ") : "No disponible";
}

function MiniSeries({ title, rows = [], field, currencyAware = false }) {
  const values = rows.map((row) => row[field]).filter((value) => value !== null && value !== undefined && Number.isFinite(Number(value)));
  const currencies = new Set(rows.filter((row) => row[field] !== null && row[field] !== undefined).map((row) => row.currency).filter(Boolean));
  if (!values.length || (currencyAware && currencies.size > 1)) return <div className="p-3 border rounded-xl border-base-300"><p className="text-xs font-semibold">{title}</p><p className="mt-4 text-xs opacity-60">No comparable en una única moneda</p></div>;
  const max = Math.max(1, ...values.map(Number));
  return <div className="p-3 border rounded-xl border-base-300">
    <p className="text-xs font-semibold">{title}</p>
    <div className="flex items-end h-24 gap-1 mt-3" aria-label={`Evolución de ${title}`}>
      {rows.map((row) => {
        const value = row[field];
        const height = value === null || value === undefined ? 0 : Math.max(3, (Number(value) / max) * 100);
        return <div key={`${field}:${row.date}`} className="flex-1 rounded-t bg-primary/70" style={{ height: `${height}%` }} title={`${row.date}: ${currencyAware ? money(value, row.currency) : decimal(value)}`} />;
      })}
    </div>
  </div>;
}

export default function MarketingPerformancePanel({ filters, onSelectContact }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [errorDetails, setErrorDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [adAccountId, setAdAccountId] = useState("all");
  const [campaignId, setCampaignId] = useState("all");
  const [adId, setAdId] = useState("all");
  const [expandedCampaign, setExpandedCampaign] = useState("");
  const [showContacts, setShowContacts] = useState(false);
  const [conversionBusy, setConversionBusy] = useState("");
  const [conversionNotice, setConversionNotice] = useState("");

  const load = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    setError("");
    setErrorDetails(null);
    try {
      const range = periodRange(filters.period, filters.customStart, filters.customEnd);
      setData(await getMarketingDashboard({ ...filters, ...range, adAccountId, campaignId, adId, forceRefresh }));
    } catch (loadError) {
      setError(loadError?.message || "No se pudo consultar el rendimiento publicitario.");
      setErrorDetails(loadError?.details || null);
    } finally {
      setLoading(false);
    }
  }, [adAccountId, adId, campaignId, filters]);

  useEffect(() => { load(false); }, [load]);

  const runConversionAction = async (key, action) => {
    setConversionBusy(key);
    setConversionNotice("");
    setError("");
    try {
      const result = await action();
      if (key === "batch") {
        setConversionNotice(result.enabled === false
          ? "El feature flag mantiene los envíos deshabilitados."
          : `Lote finalizado: ${result.processed || 0} procesadas de ${result.candidates || 0} elegibles.`);
      } else {
        setConversionNotice("Conversión individual procesada de forma segura.");
      }
      await load(false);
    } catch (actionError) {
      setError(actionError?.message || "No se pudieron procesar las conversiones.");
    } finally {
      setConversionBusy("");
    }
  };

  const campaigns = useMemo(() => (data?.options?.campaigns || []).filter((row) => adAccountId === "all" || row.accountId === adAccountId), [adAccountId, data]);
  const ads = useMemo(() => (data?.options?.ads || []).filter((row) => (campaignId === "all" || row.campaignId === campaignId) && (adAccountId === "all" || row.accountId === adAccountId)), [adAccountId, campaignId, data]);
  const metrics = data?.metrics || {};
  const currency = metrics.monetaryCurrency;
  const ranking = useMemo(() => [...(data?.campaigns || [])].sort((left, right) =>
    (right.confirmedSales || 0) - (left.confirmedSales || 0) ||
    (right.roas ?? -1) - (left.roas ?? -1) ||
    (left.costPerRealLead ?? Number.POSITIVE_INFINITY) - (right.costPerRealLead ?? Number.POSITIVE_INFINITY)
  ), [data?.campaigns]);

  return <section className="space-y-4" data-testid="marketing-performance">
    <div className="p-5 border shadow-sm rounded-3xl border-primary/20 bg-gradient-to-br from-primary/10 via-base-100 to-secondary/10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><p className="text-xs font-semibold tracking-[0.18em] uppercase text-primary">Meta Marketing API + CRM</p><h3 className="mt-2 text-xl font-bold md:text-2xl">Rentabilidad publicitaria verificable</h3><p className="max-w-3xl mt-2 text-sm opacity-70">La inversión usa la fecha reportada por Meta. Los leads usan el primer ingreso en CRM y solo se atribuyen cuando `source_id` coincide exactamente con un anuncio accesible.</p></div>
        <button className="btn btn-sm btn-outline" onClick={() => load(true)} disabled={loading || !data?.meta?.configured}><RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /> Actualizar Meta</button>
      </div>
      <div className="grid gap-3 mt-5 sm:grid-cols-3">
        <select className="select select-bordered select-sm" value={adAccountId} onChange={(event) => { setAdAccountId(event.target.value); setCampaignId("all"); setAdId("all"); }}><option value="all">Todas las cuentas publicitarias</option>{data?.options?.accounts?.map((row) => <option key={row.id} value={row.id}>{row.name} · {row.currency || "sin moneda"}</option>)}</select>
        <select className="select select-bordered select-sm" value={campaignId} onChange={(event) => { setCampaignId(event.target.value); setAdId("all"); }}><option value="all">Todas las campañas</option>{campaigns.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select>
        <select className="select select-bordered select-sm" value={adId} onChange={(event) => setAdId(event.target.value)}><option value="all">Todos los anuncios</option>{ads.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select>
      </div>
      {data?.range ? <p className="mt-3 text-xs opacity-60">Contactos: inicio inclusivo y fin exclusivo. Meta: {data.range.metaSince} a {data.range.metaUntilInclusive}, ambos inclusive y según zona horaria de la cuenta.</p> : null}
    </div>

    {data && !data?.operation?.operationalConfigured ? <div role="status" className="alert alert-warning text-sm"><span>La nueva operación aún no tiene fecha de inicio configurada en backend. Los leads históricos están excluidos; las métricas de anuncios pueden mostrar inversión Meta pero no deben interpretarse como ROI del CRM nuevo.</span></div> : null}
    {data?.operation?.operationalStartAt ? <div role="status" className="text-xs opacity-65">Corte CRM: {new Date(data.operation.operationalStartAt).toLocaleString("es-AR")}. Los ingresos y contactos anteriores están excluidos; la inversión Meta conserva el intervalo publicitario seleccionado y debe compararse con un período equivalente.</div> : null}
    {!data?.meta?.configured && data ? <div className="alert alert-warning"><span>Integración lista pero sin conexión: faltan {data.meta.missingEnvironment?.join(", ")}. Las métricas CRM siguen disponibles; inversión y relación con anuncios quedan no disponibles.</span></div> : null}
    {error ? <div className="alert alert-error"><span>{error}{errorDetails?.category ? ` · ${errorDetails.category}${errorDetails.retryable ? " (reintentable)" : ""}` : ""}</span></div> : null}
    {loading && !data ? <div className="flex justify-center p-10"><span className="loading loading-spinner loading-lg" /></div> : null}

    {data ? <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-6">
        <Metric icon={BadgeDollarSign} label="Inversión Meta" value={<CurrencyList rows={metrics.spendByCurrency} />} detail={metrics.spendByCurrency?.length > 1 ? "No se mezclan monedas" : data.meta.configured ? "Dato reportado por Meta" : "Pendiente de credenciales"} />
        <Metric icon={Eye} label="Impresiones" value={metrics.impressions == null ? "No disponible" : integer(metrics.impressions)} detail={`Alcance ${metrics.reach == null ? "no disponible" : integer(metrics.reach)}`} />
        <Metric icon={MousePointerClick} label="Clics" value={metrics.clicks == null ? "No disponible" : integer(metrics.clicks)} detail={`CTR ${formatPercent(metrics.ctr)}`} />
        <Metric icon={BadgeDollarSign} label="CPC" value={money(metrics.cpc, currency)} detail={`CPM ${money(metrics.cpm, currency)}`} />
        <Metric icon={Users} label="Leads únicos" value={integer(metrics.uniqueLeads)} detail={`${integer(metrics.recurringLeads)} recurrentes`} />
        <Metric icon={Target} label="Atribuidos a anuncios" value={integer(metrics.attributedLeads)} detail={`${integer(metrics.unidentifiedLeads)} sin identificar`} />
        <Metric icon={Users} label="Leads calificados" value={integer(metrics.qualifiedLeads)} detail={`${formatPercent(metrics.qualificationRate)} sobre ${integer(metrics.evaluatedLeads)} evaluados`} />
        <Metric icon={BadgeDollarSign} label="Costo por lead real" value={money(metrics.costPerLead, currency)} detail="Inversión / leads atribuibles" />
        <Metric icon={BadgeDollarSign} label="Costo por calificado" value={money(metrics.costPerQualifiedLead, currency)} detail="Inversión / calificados atribuibles" />
        <Metric icon={Megaphone} label="Conversión comercial" value={formatPercent(metrics.conversionRate)} detail={`${integer(metrics.confirmedSales)} vendidos / ${integer(metrics.commercialDenominator)} calificados`} />
        <Metric icon={BadgeDollarSign} label="Presupuestos" value={integer(metrics.budgetCount)} detail={<CurrencyList rows={metrics.quoteByCurrency} />} />
        <Metric icon={BadgeDollarSign} label="Facturación confirmada" value={<CurrencyList rows={metrics.revenueByCurrency} />} detail={`${integer(metrics.confirmedRevenueCount)} contactos con importe`} />
        <Metric icon={BadgeDollarSign} label="Costo por venta" value={money(metrics.costPerConfirmedSale, currency)} detail="Solo con inversión e importe compatible" />
        <Metric icon={BadgeDollarSign} label="Ticket promedio" value={money(metrics.averageTicket, currency)} detail="Ingresos confirmados / ventas con importe" />
        <Metric icon={Target} label="ROAS de cohorte" value={metrics.roas == null ? "No disponible" : `${decimal(metrics.roas)}×`} detail="Ingresos confirmados atribuibles / inversión" />
      </div>

      <section className="p-4 border rounded-2xl border-base-300 bg-base-100" aria-label="Conversiones Meta">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h4 className="font-semibold">Conversiones Meta</h4>
            <p className="mt-1 text-xs opacity-60">Eventos persistentes de compra. Los lotes omiten conversiones enviadas, fallos definitivos y recepciones inciertas.</p>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            disabled={Boolean(conversionBusy) || !data.conversions?.featureEnabled || !((data.conversions?.summary?.pending || 0) + (data.conversions?.mode === "production" ? data.conversions?.summary?.testSent || 0 : 0))}
            onClick={() => runConversionAction("batch", () => processPendingMetaConversions(data.conversions?.batchLimit || 10))}
          >
            <RefreshCw className={`w-4 h-4 ${conversionBusy === "batch" ? "animate-spin" : ""}`} /> Procesar pendientes
          </button>
        </div>
        <div className="grid gap-3 mt-4 sm:grid-cols-2 lg:grid-cols-4">
          <Metric icon={CheckCircle2} label="Enviadas" value={integer(data.conversions?.summary?.sent)} detail="Confirmadas en producción" />
          <Metric icon={Clock3} label="Pendientes" value={integer(data.conversions?.summary?.pending)} detail={`Máximo ${data.conversions?.batchLimit || 10} por lote`} />
          <Metric icon={XCircle} label="Fallidas" value={integer(data.conversions?.summary?.failed)} detail="Reintento individual disponible" />
          <Metric icon={AlertTriangle} label="Recepción incierta" value={integer(data.conversions?.summary?.uncertain)} detail="Nunca se reenvían en lote" />
        </div>
        <div className="flex flex-wrap gap-2 mt-3 text-xs">
          <span className={`badge ${data.conversions?.featureEnabled ? "badge-success" : "badge-ghost"}`}>{data.conversions?.featureEnabled ? "Envíos habilitados" : "Feature flag deshabilitado"}</span>
          <span className="badge badge-outline">Modo {data.conversions?.mode === "test" ? "prueba" : "producción"}</span>
          <span className="badge badge-info">Pruebas recibidas: {integer(data.conversions?.summary?.testSent)}</span>
        </div>
        {conversionNotice ? <div className="mt-3 text-sm alert alert-info"><span>{conversionNotice}</span></div> : null}
        <div className="mt-4 overflow-x-auto">
          <table className="table table-sm">
            <thead><tr><th>Fecha de venta</th><th>Importe</th><th>Estado</th><th>Intentos</th><th>Último intento</th><th>Último error</th><th /></tr></thead>
            <tbody>
              {data.conversions?.history?.map((row) => {
                const [label, tone] = CONVERSION_STATUS[row.status] || [row.status || "Sin estado", "badge-ghost"];
                return <tr key={row.eventId}>
                  <td>{dateTime(row.eventTime)}</td>
                  <td>{money(row.amount, row.currency)}</td>
                  <td><span className={`badge badge-sm ${tone}`}>{label}</span></td>
                  <td>{integer(row.attempts)}</td>
                  <td>{dateTime(row.lastAttemptAt)}</td>
                  <td className="max-w-xs text-xs"><span title={row.errorMessage || ""}>{row.errorCode || row.errorMessage ? `${row.errorCode || "ERROR"}${row.errorMessage ? ` · ${row.errorMessage}` : ""}` : "—"}</span></td>
                  <td><div className="flex gap-1">
                    {onSelectContact && row.conversationId ? <button type="button" className="btn btn-xs btn-ghost" onClick={() => onSelectContact(row.conversationId)}>Ver ficha</button> : null}
                    {row.canRetry ? <button type="button" className="btn btn-xs btn-outline" disabled={Boolean(conversionBusy)} onClick={() => runConversionAction(row.eventId, () => retryMetaPurchaseConversion(row.conversationId))}>{conversionBusy === row.eventId ? <span className="loading loading-spinner loading-xs" /> : null} Reintentar</button> : null}
                  </div></td>
                </tr>;
              })}
              {!data.conversions?.history?.length ? <tr><td colSpan={7} className="py-6 text-center opacity-60">Todavía no hay eventos de conversión registrados.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </section>

      <section className="p-4 border rounded-2xl border-base-300 bg-base-100" aria-label="Atribución por canal de WhatsApp">
        <h4 className="font-semibold">Origen empresarial de los leads y atribución a Meta</h4>
        <p className="mt-1 text-xs opacity-60">Canal según el número empresarial receptor, no el teléfono del cliente. Se contabilizan únicamente los contactos del rango y filtros publicitarios seleccionados. Sin coincidencia exacta con el ID del anuncio se informa como no atribuido.</p>
        {data.channelAttribution ? <>
          {!data.channelAttribution.configured ? <p className="mt-3 text-sm text-warning">No hay canales empresariales configurados. Las oportunidades se mantienen sin identificar para evitar asignaciones incorrectas.</p> : null}
          <div className="mt-3 overflow-x-auto"><table className="table table-sm"><thead><tr><th>Canal</th><th>Consultas</th><th>Atribuidas a anuncio</th><th>Sin atribución verificada</th><th>Calificadas</th><th>Vendidas</th></tr></thead><tbody>
            {[
              ["Chat central · Cloud API", data.channelAttribution.centralConfigured, data.channelAttribution.central],
              ["WhatsApp Business vendedores", data.channelAttribution.individualConfigured, data.channelAttribution.individual],
              ["Número sin identificar / no registrado", true, data.channelAttribution.unidentified],
            ].map(([label, available, row]) => <tr key={label}><td>{label}</td>{available ? <><td>{integer(row?.leads)}</td><td>{integer(row?.attributed)}</td><td>{integer(row?.withoutVerifiedAttribution)}</td><td>{integer(row?.qualified)}</td><td>{integer(row?.sold)}</td></> : <td colSpan={5} className="opacity-60">No disponible</td>}</tr>)}
          </tbody></table></div>
          {data.channelAttribution.individualByPhone?.length ? <div className="mt-3 overflow-x-auto"><p className="mb-2 text-sm font-medium">Desglose de números individuales registrados</p><table className="table table-xs"><thead><tr><th>Phone Number ID</th><th>Consultas</th><th>Atribuidas</th><th>Calificadas</th><th>Vendidas</th></tr></thead><tbody>{data.channelAttribution.individualByPhone.map((row) => <tr key={row.phoneId}><td className="font-mono">{row.phoneId}</td><td>{integer(row.leads)}</td><td>{integer(row.attributed)}</td><td>{integer(row.qualified)}</td><td>{integer(row.sold)}</td></tr>)}</tbody></table></div> : null}
          <p className="mt-2 text-xs opacity-60">{data.channelAttribution.note} Estas cifras dependen de la cobertura real de mensajes y de la integración de Meta; no representan automáticamente todas las consultas recibidas en las aplicaciones individuales.</p>
        </> : <p className="mt-3 text-sm opacity-60">El backend todavía no entrega el desglose por canal.</p>}
      </section>

      <section className="p-4 border rounded-2xl border-base-300 bg-base-100">
        <h4 className="flex items-center gap-2 font-semibold"><Bot className="w-4 h-4" /> Publicidad + chatbot + venta</h4>
        <p className="mt-1 text-xs opacity-60">Embudo limitado a contactos atribuidos por evidencia exacta. Los clics son métricas de Meta; formularios, transferencias y ventas son observaciones del CRM.</p>
        <div className="grid gap-3 mt-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
          <Metric icon={Bot} label="Atendidos por bot" value={integer(metrics.chatbot?.contacts)} detail={`${integer(metrics.chatbot?.formsCompleted)} formularios completos`} />
          <Metric icon={Users} label="Transferencias" value={integer(metrics.chatbot?.transfers)} detail={`${integer(metrics.chatbot?.transferErrors)} por error/límite`} />
          <Metric icon={Target} label="Pendientes de humano" value={integer(metrics.chatbot?.pendingHuman)} detail={`Respuesta ${formatDuration(metrics.chatbot?.averageFirstHumanResponseSeconds)}`} />
          <Metric icon={BarChart3} label="Clic → contacto" value={formatPercent(metrics.chatbot?.contactFromClickRate)} detail="Contactos atribuidos / clics Meta" />
          <Metric icon={BarChart3} label="Contacto → formulario" value={formatPercent(metrics.chatbot?.contactToFormRate)} detail="Formularios / contactos atribuidos" />
          <Metric icon={BarChart3} label="Formulario → venta" value={formatPercent(metrics.chatbot?.formToSaleRate)} detail={`${integer(metrics.chatbot?.sales)} ventas atribuidas`} />
        </div>
        {metrics.chatbot?.lossReasons?.length ? <div className="mt-4 text-xs"><b>Motivos de pérdida:</b> {metrics.chatbot.lossReasons.map((item) => `${item.reason}: ${item.count}`).join(" · ")}</div> : null}
      </section>

      <section className="p-4 border rounded-2xl border-base-300 bg-base-100">
        <h4 className="font-semibold">Ranking de campañas por ventas confirmadas</h4>
        <p className="mt-1 text-xs opacity-60">Se priorizan las ventas registradas por el CRM. ROAS y CPL se comparan solo dentro de cada moneda. El ROAS usa la cohorte de contactos ingresados en el período; no es rentabilidad económica neta y no descuenta costos ni márgenes.</p>
        <div className="mt-3 overflow-x-auto"><table className="table table-sm"><thead><tr><th>Campaña</th><th>Ventas</th><th>Formularios</th><th>Contactos atribuibles</th><th>ROAS</th><th>Costo por venta</th></tr></thead><tbody>
          {ranking.slice(0, 10).map((row) => <tr key={row.campaignId}><td>{row.campaignName}</td><td>{integer(row.confirmedSales)}</td><td>{integer(row.completedForms)}</td><td>{integer(row.realLeads)}</td><td>{row.roas == null ? "No disponible" : `${decimal(row.roas)}×`}</td><td>{money(row.costPerConfirmedSale, row.currency)}</td></tr>)}
          {!ranking.length ? <tr><td colSpan={6} className="py-5 text-center opacity-60">No hay campañas para el rango seleccionado.</td></tr> : null}
        </tbody></table></div>
      </section>

      <section className="p-4 overflow-hidden border rounded-2xl border-base-300 bg-base-100">
        <h4 className="font-semibold">Rendimiento por campaña</h4>
        <p className="mt-1 text-xs opacity-60">“Resultados Meta” conserva las acciones que Meta reporta; no se equiparan a los leads recibidos por el CRM.</p>
        <div className="mt-4 overflow-x-auto"><table className="table table-sm"><thead><tr><th>Campaña</th><th>Estado</th><th>Inversión</th><th>Impresiones</th><th>Clics</th><th>CTR</th><th>Resultados Meta</th><th>Leads reales</th><th>Calificados</th><th>CPL real</th><th>CPL calificado</th><th /></tr></thead><tbody>
          {data.campaigns?.map((row) => <Fragment key={row.campaignId}>
            <tr key={row.campaignId}><td><div className="font-semibold">{row.campaignName}</div><div className="font-mono text-[10px] opacity-60">{row.campaignId}</div></td><td>{row.effectiveStatus || row.status || "No disponible"}</td><td>{money(row.spend, row.currency)}</td><td>{row.impressions == null ? "—" : integer(row.impressions)}</td><td>{row.clicks == null ? "—" : integer(row.clicks)}</td><td>{formatPercent(row.ctr)}</td><td title={row.metaResults?.map((item) => `${item.type}: ${item.value}`).join("\n")}>{row.metaResults?.length ? `${row.metaResults[0].type}: ${integer(row.metaResults[0].value)}` : "No disponible"}</td><td>{integer(row.realLeads)}</td><td>{integer(row.qualifiedLeads)}</td><td>{money(row.costPerRealLead, row.currency)}</td><td>{money(row.costPerQualifiedLead, row.currency)}</td><td><button className="btn btn-xs btn-outline" onClick={() => setExpandedCampaign(expandedCampaign === row.campaignId ? "" : row.campaignId)}>Anuncios</button></td></tr>
            {expandedCampaign === row.campaignId ? <tr key={`${row.campaignId}:detail`}><td colSpan={12}><div className="p-3 rounded-xl bg-base-200"><table className="table table-xs"><thead><tr><th>Anuncio</th><th>Estado</th><th>Inversión</th><th>Impresiones</th><th>Clics</th><th>CTR</th><th>CPC</th><th>CPM</th><th>Resultados Meta</th><th>Leads</th><th>Calificados</th><th>Formularios</th><th>Ventas</th><th>CPL</th><th>Contactos</th></tr></thead><tbody>{row.ads?.map((item) => <tr key={item.id}><td>{item.name}<div className="font-mono text-[10px] opacity-60">{item.id}</div></td><td>{item.effectiveStatus || item.status || "—"}</td><td>{money(item.spend, item.currency)}</td><td>{item.impressions == null ? "No disponible" : integer(item.impressions)}</td><td>{item.clicks == null ? "No disponible" : integer(item.clicks)}</td><td>{formatPercent(item.ctr)}</td><td>{money(item.cpc, item.currency)}</td><td>{money(item.cpm, item.currency)}</td><td title={item.metaResults?.map((action) => `${action.type}: ${action.value}`).join("\n")}>{item.metaResults?.length ? `${item.metaResults[0].type}: ${integer(item.metaResults[0].value)}` : "No disponible"}</td><td>{integer(item.realLeads)}</td><td>{integer(item.qualifiedLeads)}</td><td>{integer(item.completedForms)}</td><td>{integer(item.confirmedSales)}</td><td>{money(item.costPerLead, item.currency)}</td><td><div className="flex flex-wrap gap-1">{item.contactIds?.slice(0, 8).map((id) => <button key={id} className="btn btn-xs btn-ghost" onClick={() => onSelectContact(id)}>Abrir ficha</button>)}</div></td></tr>)}</tbody></table></div></td></tr> : null}
          </Fragment>)}
          {!data.campaigns?.length ? <tr><td colSpan={12} className="py-8 text-center opacity-60">Sin campañas o datos publicitarios disponibles para el período.</td></tr> : null}
        </tbody></table></div>
      </section>

      <section className="p-4 border rounded-2xl border-base-300 bg-base-100">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h4 className="font-semibold">Contactos atribuibles a anuncios</h4><p className="mt-1 text-xs opacity-60">Solo coincidencia exacta de source_id con un anuncio accesible. Hasta 500 contactos por consulta; ver advertencia de cobertura.</p></div>
          <button type="button" className="btn btn-sm btn-outline" onClick={() => setShowContacts((current) => !current)} aria-expanded={showContacts}>{showContacts ? "Ocultar contactos" : "Ver contactos"}</button>
        </div>
        {showContacts ? <div className="mt-3 overflow-x-auto max-h-96"><table className="table table-sm table-pin-rows"><thead><tr><th>Contacto</th><th>Fecha de ingreso</th><th>Campaña</th><th>Anuncio</th><th>Calificación</th><th>Resultado</th><th>Formulario</th><th>Ficha</th></tr></thead><tbody>
          {data.attributedContacts?.map((row) => <tr key={row.id}><td><div className="font-medium">{row.name}</div><div className="text-xs opacity-60">{row.phone || "Sin teléfono"}</div></td><td>{row.firstInboundAt ? String(row.firstInboundAt).slice(0, 19).replace("T", " ") : "No disponible"}</td><td>{row.campaignName || "No disponible"}</td><td>{row.adName || row.adId || "No disponible"}</td><td>{row.crmQualification || "Sin evaluar"}</td><td>{row.crmOutcome || "Sin resultado"}</td><td>{row.chatbotFormCompleted ? "Completo" : "No confirmado"}</td><td><button type="button" className="btn btn-xs btn-outline" disabled={!row.id || !onSelectContact} onClick={() => onSelectContact?.(row.id)}>Abrir ficha</button></td></tr>)}
          {!data.attributedContacts?.length ? <tr><td colSpan={8} className="py-6 text-center opacity-60">No se encontraron contactos atribuibles en el período.</td></tr> : null}
        </tbody></table></div> : null}
      </section>

      <section className="p-4 border rounded-2xl border-base-300 bg-base-100">
        <h4 className="font-semibold">Evolución diaria</h4>
        <p className="mt-1 text-xs opacity-60">Inversión, leads, calificados y costo por lead mantienen sus fechas de origen separadas.</p>
        <div className="grid gap-3 mt-4 sm:grid-cols-2 xl:grid-cols-4">
          <MiniSeries title="Inversión" rows={data.timeline} field="spend" currencyAware />
          <MiniSeries title="Leads" rows={data.timeline} field="leads" />
          <MiniSeries title="Calificados" rows={data.timeline} field="qualifiedLeads" />
          <MiniSeries title="Costo por lead" rows={data.timeline} field="costPerLead" currencyAware />
        </div>
        <div className="mt-4 overflow-x-auto max-h-80"><table className="table table-sm table-pin-rows"><thead><tr><th>Día</th><th>Inversión</th><th>Leads</th><th>Atribuidos</th><th>Calificados</th><th>CPL</th></tr></thead><tbody>{data.timeline?.map((row) => <tr key={row.date}><td>{row.date}</td><td>{money(row.spend, row.currency)}</td><td>{integer(row.leads)}</td><td>{integer(row.attributedLeads)}</td><td>{integer(row.qualifiedLeads)}</td><td>{money(row.costPerLead, row.currency)}</td></tr>)}</tbody></table></div>
      </section>

      <p className="text-xs opacity-60">Atribución: {data.definitions?.attribution}. Denominador de conversión: {data.definitions?.conversionDenominator}. {data.coverage?.conversationsTruncated ? "Advertencia: se alcanzó el límite de lectura de conversaciones; los conteos pueden estar incompletos." : ""}</p>
    </> : null}
  </section>;
}
