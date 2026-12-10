import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, MapPin, Users } from "lucide-react";
import { getCrmZoneContacts } from "../../services/crmManagement.js";
import { periodRange, whatsappUrl } from "../../lib/crmManagement.js";

const count = (value) => Number(value || 0).toLocaleString("es-AR");
const money = (amount, currency) => new Intl.NumberFormat("es-AR", { style: "currency", currency, maximumFractionDigits: 2 }).format(Number(amount));

function Metric({ title, value, caption }) {
  return <div className="p-4 border rounded-xl border-base-300 bg-base-200/30">
    <div className="text-xs tracking-wide uppercase opacity-65">{title}</div>
    <div className="mt-1 text-2xl font-bold tabular-nums">{count(value)}</div>
    {caption ? <p className="mt-1 text-xs opacity-65">{caption}</p> : null}
  </div>;
}

function Breakdown({ title, rows, emptyText }) {
  return <section className="p-4 border rounded-2xl border-base-300 bg-base-100">
    <h4 className="font-semibold">{title}</h4>
    <div className="mt-3 space-y-2">
      {rows?.length ? rows.map((row) => <div key={row.key} className="flex items-center justify-between gap-3 text-sm border-b pb-2 border-base-200">
        <span>{row.key}</span><strong className="tabular-nums">{count(row.count)}</strong>
      </div>) : <p className="text-sm opacity-60">{emptyText || "Sin datos clasificados"}</p>}
    </div>
  </section>;
}

export default function CrmExcelInsights({ data, filters, onSelectContact }) {
  const excel = data?.excelAnalytics || {};
  const zoneData = data?.breakdowns?.customerZone || [];
  const [zone, setZone] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!zone) { setResult(null); return; }
    let active = true;
    setLoading(true);
    setError("");
    getCrmZoneContacts({ ...filters, ...periodRange(filters.period, filters.customStart, filters.customEnd) }, zone, page)
      .then((response) => { if (active) setResult(response); })
      .catch((err) => { if (active) { setError(err?.message || "No se pudieron cargar los teléfonos."); setResult(null); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [zone, page, filters]);

  const openZone = (value) => { setZone(value); setPage(1); setResult(null); };
  const classifiedOutcomes = excel.outcome || [];
  const filteredReasons = (excel.unqualifiedReasons || []).filter((row) => row.count);
  const lossReasons = (excel.outcomeReasons || []).filter((row) => row.count);
  const zoneTotals = data?.customerZoneSummary || {};
  return <div className="space-y-4" data-testid="excel-commercial-insights">
    <section className="p-4 space-y-4 border rounded-2xl border-base-300 bg-base-100">
      <div>
        <h3 className="text-lg font-semibold">Calidad de consultas y estados del Excel</h3>
        <p className="mt-1 text-xs opacity-65">Se calculan con la clasificación manual guardada en cada contacto. Los registros históricos sin clasificar no se convierten automáticamente en ventas.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric title="Consultas del período" value={excel.total} />
        <Metric title="Calificadas" value={excel.qualified} />
        <Metric title="No calificadas" value={excel.unqualified} />
        <Metric title="Sin calificar" value={excel.unclassified} caption="Sin dato o pendiente de calificación" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {classifiedOutcomes.map((row) => <Metric key={row.key} title={row.key} value={row.count} />)}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric title="Presupuestos registrados" value={excel.budgets?.count || 0} caption={(excel.budgets?.byCurrency || []).map((row) => money(row.amount, row.currency)).join(" · ") || "Sin importes"} />
        <Metric title="Ventas con importe confirmado" value={excel.confirmedRevenue?.count || 0} caption={(excel.confirmedRevenue?.byCurrency || []).map((row) => money(row.amount, row.currency)).join(" · ") || "Sin facturación confirmada"} />
      </div>
      <p className="text-xs opacity-60">Clasificados por resultado: {count(excel.classified)}. Estos resultados no representan importes de facturación ni modifican el estado CRM preexistente.</p>
    </section>

    <div className="grid gap-4 xl:grid-cols-2">
      <section className="p-4 border rounded-2xl border-base-300 bg-base-100">
        <h3 className="font-semibold">Embudo por etapa alcanzada</h3>
        <p className="mt-1 text-xs opacity-60">Cada etapa incluye los contactos que llegaron a ella o a una posterior. Solo se contabilizan etapas declaradas.</p>
        <div className="mt-4 space-y-3">
          {excel.stages?.map((stage) => <div key={stage.key}>
            <div className="flex justify-between mb-1 text-xs"><span>{stage.key}</span><span className="font-semibold">{count(stage.reached)} · {count(stage.exact)} en esta etapa</span></div>
            <progress className="w-full progress progress-primary" value={stage.reached} max={Math.max(1, excel.total || 0)} />
          </div>)}
        </div>
        <p className="mt-4 text-xs opacity-60">Sin etapa registrada: {count(excel.withoutStage)}. No se infiere la etapa desde el estado antiguo.</p>
      </section>
      <div className="grid gap-4">
        <Breakdown title="Motivos de no calificación" rows={filteredReasons} />
        <Breakdown title="Motivos de pérdida o congelamiento" rows={lossReasons} />
      </div>
    </div>

    <section className="p-4 border rounded-2xl border-base-300 bg-base-100">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="flex items-center gap-2 text-lg font-semibold"><MapPin className="w-5 h-5" /> Consultas por zona del cliente</h3>
          <p className="mt-1 text-xs opacity-65">Localidad declarada en la ficha, no la zona del número WABA. Tocá una zona para revisar los números únicos.</p>
        </div>
        <span className="text-sm badge badge-outline"><Users className="w-3 h-3 mr-1" /> {count(zoneTotals.uniqueNumbers)} números únicos</span>
      </div>
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <Metric title="Números con zona identificada" value={zoneTotals.identifiedNumbers} />
        <Metric title="Registros sin número" value={zoneTotals.withoutPhone} caption="No se incluyen en números únicos" />
      </div>
      <div className="overflow-x-auto">
        <table className="table table-sm">
          <thead><tr><th>Zona del cliente</th><th className="text-right">Números únicos</th><th className="text-right">Conversaciones</th><th /></tr></thead>
          <tbody>
            {zoneData.map((row) => <tr key={row.key}>
              <td className="font-medium">{row.key}</td>
              <td className="text-right font-semibold tabular-nums">{count(row.uniqueNumbers)}</td>
              <td className="text-right tabular-nums">{count(row.conversations)}</td>
              <td className="text-right"><button type="button" disabled={!row.uniqueNumbers} className="btn btn-xs btn-outline" onClick={() => openZone(row.key)}>Ver números</button></td>
            </tr>)}
            {!zoneData.length ? <tr><td colSpan={4} className="py-6 text-center opacity-60">Sin contactos en el período seleccionado.</td></tr> : null}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs opacity-60">Un número se cuenta una sola vez. Si dos conversaciones del mismo número presentan zonas distintas, queda en “Zona por revisar” para evitar doble conteo. “Sin identificar” no implica que pertenezca a la zona operativa.</p>
      {data?.coverage?.conversationsTruncated ? <p className="mt-2 text-xs font-semibold text-warning">Reporte parcial: se alcanzó el límite de lectura de conversaciones.</p> : null}
    </section>

    {zone && <div role="dialog" aria-modal="true" aria-label={`Números de ${zone}`} className="fixed inset-0 z-[120] flex items-center justify-center p-3 bg-black/60">
      <div className="flex flex-col w-full max-w-4xl border shadow-xl max-h-[90vh] rounded-2xl border-base-300 bg-base-100">
        <div className="flex justify-between gap-3 p-4 border-b border-base-300"><div><h3 className="font-semibold">Números · {zone}</h3><p className="text-xs opacity-60">{loading ? "Cargando…" : `${count(result?.total)} teléfonos únicos`}</p></div><button className="btn btn-sm btn-ghost" onClick={() => setZone("")}>Cerrar</button></div>
        <div className="p-4 overflow-y-auto">
          {error ? <div className="alert alert-error">{error}</div> : null}
          {loading ? <p className="text-sm opacity-60">Consultando contactos…</p> : <div className="overflow-x-auto"><table className="table table-sm"><thead><tr><th>Contacto</th><th>Teléfono</th><th>Vendedor</th><th>Calificación</th><th></th></tr></thead><tbody>
            {result?.contacts?.map((row) => <tr key={row.id}><td>{row.name}</td><td><a className="link link-primary" href={whatsappUrl(row.phone)} target="_blank" rel="noreferrer">{row.phone}</a></td><td>{row.assignedToName || row.assignedToEmail || "Sin asignar"}</td><td>{row.crmQualification || "Sin clasificar"}</td><td><button className="btn btn-xs btn-primary" onClick={() => { setZone(""); onSelectContact(row.id); }}>Ficha</button></td></tr>)}
            {!result?.contacts?.length ? <tr><td colSpan={5} className="py-6 text-center opacity-60">Sin números en esta zona.</td></tr> : null}
          </tbody></table></div>}
          {result?.truncated ? <p className="mt-3 text-xs text-warning">Lectura parcial: se alcanzó el límite de consultas.</p> : null}
        </div>
        <div className="flex items-center justify-between p-3 border-t border-base-300"><button className="btn btn-sm btn-outline" disabled={loading || page <= 1} onClick={() => setPage((p) => p - 1)}><ChevronLeft className="w-4 h-4" /> Anterior</button><span className="text-xs">Página {page} de {Math.max(1, Math.ceil((result?.total || 0) / 30))}</span><button className="btn btn-sm btn-outline" disabled={loading || page * 30 >= (result?.total || 0)} onClick={() => setPage((p) => p + 1)}>Siguiente <ChevronRight className="w-4 h-4" /></button></div>
      </div>
    </div>}
  </div>;
}
