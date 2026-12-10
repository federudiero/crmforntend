import { createElement, useCallback, useEffect, useState } from "react";
import { Bot, CheckCircle2, Clock3, RefreshCw, ShoppingCart, UserRoundCheck, Users } from "lucide-react";
import { getCrmDashboard } from "../../services/crmManagement.js";
import { formatDuration } from "../../lib/crmManagement.js";

function Metric({ icon, label, value, detail }) {
  return <article className="rounded-2xl border border-base-300 bg-base-100 p-4"><div className="flex justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide opacity-60">{label}</p><p className="mt-2 text-2xl font-bold tabular-nums">{value}</p></div>{createElement(icon, { className: "h-5 w-5 text-primary" })}</div>{detail ? <p className="mt-2 text-xs opacity-60">{detail}</p> : null}</article>;
}

export default function ChatbotStatisticsPanel() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async () => { setLoading(true); setError(""); try { setData(await getCrmDashboard({ scope: "current", period: "30d", seller: "all", status: "all" })); } catch (cause) { setError(cause?.message || "No se pudieron cargar las estadísticas del chatbot."); } finally { setLoading(false); } }, []);
  useEffect(() => { load(); }, [load]);
  const metrics = data?.metrics?.chatbot || {};
  return <div className="space-y-4" data-testid="chatbot-statistics">
    <header className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Chatbot</p><h2 className="mt-1 text-2xl font-bold">Estadísticas de la operación nueva</h2><p className="mt-1 text-sm opacity-65">Sesiones reales registradas; las simulaciones del editor no se contabilizan.</p></div><button type="button" className="btn btn-sm btn-outline" onClick={load} disabled={loading}><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Actualizar</button></header>
    {error ? <div className="alert alert-error"><span>{error}</span></div> : null}
    {loading && !data ? <div className="grid h-48 place-items-center"><span className="loading loading-spinner loading-lg" /></div> : null}
    {data ? <><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6"><Metric icon={Bot} label="Contactos con bot" value={metrics.contacts || 0} detail="Sesiones observadas" /><Metric icon={CheckCircle2} label="Formularios completos" value={metrics.formsCompleted || 0} detail="Datos recopilados" /><Metric icon={ShoppingCart} label="Pedidos confirmados" value={metrics.ordersConfirmedByCustomer || 0} detail="No equivalen a ventas" /><Metric icon={Users} label="Transferencias" value={metrics.transfers || 0} detail={`${metrics.earlyHumanRequests || 0} solicitudes anticipadas`} /><Metric icon={UserRoundCheck} label="Pendientes de humano" value={metrics.pendingHuman || 0} detail={`${metrics.failures || 0} por error o límite`} /><Metric icon={Clock3} label="Tiempo hasta humano" value={formatDuration(metrics.averageTimeToHumanSeconds)} detail={`${metrics.responseSamples || 0} muestras verificadas`} /></div><section className="rounded-2xl border border-base-300 bg-base-100 p-4"><h3 className="font-semibold">Abandonos observados</h3><p className="mt-1 text-sm opacity-70">{metrics.abandoned || 0} sesiones sin transferencia y sin actividad durante el umbral definido por backend.</p></section></> : null}
  </div>;
}
