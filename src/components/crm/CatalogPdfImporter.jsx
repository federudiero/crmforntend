import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, FileSearch, FileUp, RotateCcw } from "lucide-react";
import {
  confirmChatbotCatalogImport,
  listChatbotCatalogImports,
  previewChatbotCatalogPdf,
  revertChatbotCatalogImport,
} from "../../services/crmManagement.js";

const MAX_BYTES = 10 * 1024 * 1024;
const ACTIONS = [
  ["create", "Crear"],
  ["update", "Actualizar"],
  ["omit", "Omitir"],
  ["review", "Revisar"],
];

function summaryText(summary = {}) {
  return `${summary.created || 0} creados · ${summary.updated || 0} actualizados · ${summary.omitted || 0} omitidos · ${summary.rejected || 0} rechazados`;
}

export default function CatalogPdfImporter({ open, catalog, onClose, onChanged }) {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [rows, setRows] = useState([]);
  const [history, setHistory] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [phase, setPhase] = useState("waiting");

  const loadHistory = useCallback(async () => {
    if (!catalog?.id) return;
    try {
      const result = await listChatbotCatalogImports(catalog.id);
      setHistory(result.imports || []);
    } catch (historyError) {
      setError(historyError.message || "No se pudo consultar el historial de importaciones.");
    }
  }, [catalog?.id]);

  useEffect(() => {
    setFile(null); setPreview(null); setRows([]); setError(""); setNotice(""); setPhase("waiting");
    loadHistory();
  }, [catalog?.id, loadHistory]);

  const selectedCount = useMemo(() => rows.filter((row) => row.selected !== false && ["create", "update"].includes(row.action)).length, [rows]);
  const reviewSummary = useMemo(() => ({
    newProducts: rows.filter((row) => row.duplicateStatus === "new").length,
    existingProducts: rows.filter((row) => row.duplicateStatus && row.duplicateStatus !== "new").length,
    updates: rows.filter((row) => row.selected !== false && row.action === "update").length,
    ambiguous: rows.filter((row) => row.action === "review" || row.duplicateStatus === "ambiguous").length,
    excluded: rows.filter((row) => row.selected === false || row.action === "omit").length,
  }), [rows]);

  function patchRow(index, patch) {
    setRows((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, ...patch } : row));
  }

  async function analyze() {
    setError(""); setNotice(""); setPreview(null); setRows([]);
    if (!file) { setError("Seleccioná un archivo PDF."); return; }
    if (file.size > MAX_BYTES) { setError("El PDF supera el máximo de 10 MB."); return; }
    setBusy(true); setPhase("analyzing");
    try {
      const result = await previewChatbotCatalogPdf(catalog.id, file);
      setPreview(result.preview);
      setRows(result.preview?.rows || []);
      setPhase(result.preview?.rows?.length ? "found" : "review");
      if (result.preview?.document?.kind === "visual") {
        setNotice("El documento es visual: no se importará nada automáticamente.");
      }
    } catch (analyzeError) {
      setError(analyzeError.message || "No se pudo analizar el PDF."); setPhase("error");
    } finally { setBusy(false); }
  }

  async function confirmImport() {
    setError(""); setNotice("");
    if (!preview || selectedCount < 1) { setError("No hay filas listas para importar."); return; }
    const invalidUpdate = rows.some((row) => row.selected !== false && row.action === "update" && !row.existingSku);
    if (invalidUpdate) { setError("Cada actualización debe indicar el producto existente."); return; }
    setBusy(true); setPhase("importing");
    try {
      const result = await confirmChatbotCatalogImport({
        catalogId: catalog.id,
        expectedRevision: preview.catalogRevision,
        requestId: crypto.randomUUID().replace(/-/g, ""),
        source: preview.source,
        rows,
      });
      setNotice(`Importación completada: ${summaryText(result.import?.summary)}.`);
      setPhase("completed");
      setPreview(null); setRows([]); setFile(null);
      await onChanged?.(result.import);
      await loadHistory();
    } catch (confirmError) {
      setError(confirmError.status === 409 ? "El catálogo cambió desde la vista previa. Volvé a analizar el PDF." : (confirmError.message || "No se pudo confirmar la importación.")); setPhase("error");
    } finally { setBusy(false); }
  }

  async function revertImport(item) {
    if (!window.confirm("Se revertirán sólo los productos que no hayan sido modificados después. ¿Continuar?")) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await revertChatbotCatalogImport(item.id, catalog.revision);
      setNotice(`Reversión finalizada: ${result.revert?.reverted || 0} cambios revertidos y ${result.revert?.skipped || 0} preservados por cambios posteriores.`);
      await onChanged?.(result.revert);
      await loadHistory();
    } catch (revertError) {
      setError(revertError.status === 409 ? "El catálogo cambió. Actualizá la pantalla antes de revertir." : (revertError.message || "No se pudo revertir la importación."));
    } finally { setBusy(false); }
  }

  if (!open) return null;
  const phaseLabel = {
    waiting: "Esperando archivo", analyzing: "Analizando PDF", found: "Productos encontrados",
    review: "Requiere revisión", ready: "Listo para importar", importing: "Importando",
    completed: "Importación completada", error: "Error",
  }[selectedCount > 0 && phase === "found" ? "ready" : phase] || "Esperando archivo";
  return <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/55 p-3" role="dialog" aria-modal="true" aria-label="Importar catálogo desde PDF" data-testid="catalog-pdf-importer">
  <section className="max-h-[94vh] w-full max-w-[1500px] overflow-auto rounded-2xl border border-base-300 bg-base-100 p-4 shadow-2xl md:p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h3 className="flex items-center gap-2 text-lg font-semibold"><FileUp className="h-5 w-5"/> Importar desde PDF</h3><p className="mt-1 text-xs opacity-70">1. Seleccioná el archivo · 2. Analizá · 3. Revisá · 4. Confirmá. El análisis no guarda productos.</p><span className={`badge mt-2 badge-sm ${phase === "error" ? "badge-error" : phase === "completed" ? "badge-success" : "badge-info"}`}>{phaseLabel}</span></div>
      <div className="flex flex-wrap gap-2">
        <input type="file" accept="application/pdf,.pdf" className="file-input file-input-bordered file-input-sm max-w-xs" disabled={busy} onChange={(event) => setFile(event.target.files?.[0] || null)}/>
        <button type="button" className="btn btn-sm btn-outline" disabled={busy || !file} onClick={analyze}><FileSearch className="h-4 w-4"/> {busy ? "Procesando…" : "Analizar PDF"}</button>
        <button type="button" className="btn btn-sm btn-ghost" disabled={busy} onClick={onClose}>Cerrar</button>
      </div>
    </div>
    {error ? <div className="alert alert-error mt-3 text-sm"><AlertTriangle className="h-4 w-4"/>{error}</div> : null}
    {notice ? <div className="alert alert-info mt-3 text-sm">{notice}</div> : null}
    {preview?.warnings?.length ? <div className="mt-3 rounded-lg border border-warning/40 bg-warning/10 p-3 text-xs"><b>Observaciones:</b><ul className="mt-1 list-disc pl-5">{preview.warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul></div> : null}
    {preview ? <div className="mt-4 space-y-3">
      <div className="flex flex-wrap justify-between gap-2 text-xs opacity-75"><span>{preview.source.fileName} · {preview.source.pageCount} páginas · {(preview.source.size / 1024 / 1024).toFixed(2)} MB</span><span>{rows.length} filas detectadas · {selectedCount} listas</span></div>
      <div className="grid gap-2 text-center text-xs sm:grid-cols-5"><div className="rounded-lg bg-base-200 p-2"><b>{reviewSummary.newProducts}</b><br/>Nuevos</div><div className="rounded-lg bg-base-200 p-2"><b>{reviewSummary.existingProducts}</b><br/>Existentes</div><div className="rounded-lg bg-base-200 p-2"><b>{reviewSummary.updates}</b><br/>A actualizar</div><div className="rounded-lg bg-warning/15 p-2"><b>{reviewSummary.ambiguous}</b><br/>Ambiguos</div><div className="rounded-lg bg-base-200 p-2"><b>{reviewSummary.excluded}</b><br/>Excluidos</div></div>
      {rows.length ? <div className="max-h-[520px] overflow-auto rounded-lg border border-base-300 bg-base-100">
        <table className="table table-xs table-pin-rows min-w-[1350px]"><thead><tr><th>Importar</th><th>Producto / SKU</th><th>Categoría</th><th>Variante</th><th>Presentación</th><th>Unidad</th><th>Precio</th><th>Coincidencia</th><th>Acción</th><th>Origen</th></tr></thead>
          <tbody>{rows.map((row, index) => <tr key={row.id || index} className={row.action === "review" ? "bg-warning/10" : ""}>
            <td><input type="checkbox" className="checkbox checkbox-xs" checked={row.selected !== false} onChange={(event) => patchRow(index, { selected: event.target.checked })}/></td>
            <td><input className="input input-bordered input-xs mb-1 w-52" value={row.name} onChange={(event) => patchRow(index, { name: event.target.value })}/><input className="input input-bordered input-xs w-52 font-mono" value={row.sku} disabled={row.action === "update"} onChange={(event) => patchRow(index, { sku: event.target.value.toUpperCase() })}/>{row.reviewReason ? <p className="mt-1 max-w-52 text-[10px] text-warning-content">{row.reviewReason}</p> : null}</td>
            <td><input className="input input-bordered input-xs w-40" value={row.category || ""} onChange={(event) => patchRow(index, { category: event.target.value })}/></td>
            <td><input className="input input-bordered input-xs w-32" value={row.variant || ""} onChange={(event) => patchRow(index, { variant: event.target.value })}/></td>
            <td><input className="input input-bordered input-xs w-32" value={row.presentation || ""} onChange={(event) => patchRow(index, { presentation: event.target.value })}/></td>
            <td><input className="input input-bordered input-xs w-20" value={row.unit || ""} onChange={(event) => patchRow(index, { unit: event.target.value })}/></td>
            <td><input type="number" min="1" step="1" className="input input-bordered input-xs w-28" value={row.price ?? ""} onChange={(event) => patchRow(index, { price: event.target.value === "" ? null : Number(event.target.value) })}/></td>
            <td>{row.action === "update" || row.duplicateStatus !== "new" ? <select className="select select-bordered select-xs w-48" value={row.existingSku || ""} onChange={(event) => patchRow(index, { existingSku: event.target.value })}><option value="">Seleccionar coincidencia</option>{(catalog.products || []).map((product) => <option key={product.sku} value={product.sku}>{product.name} · {product.presentation || product.sku}</option>)}</select> : <span className="badge badge-success badge-sm">Nuevo</span>}</td>
            <td><select className="select select-bordered select-xs w-28" value={row.action} onChange={(event) => patchRow(index, { action: event.target.value, selected: ["create", "update"].includes(event.target.value) })}>{ACTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></td>
            <td className="max-w-48 text-[10px]">Pág. {row.origin?.page || "?"}, línea {row.origin?.line || "?"}<div className="truncate opacity-60" title={row.origin?.text || ""}>{row.origin?.text || "—"}</div></td>
          </tr>)}</tbody></table>
      </div> : <p className="rounded-lg border border-base-300 bg-base-100 p-3 text-sm">No hay filas importables. El documento debe revisarse manualmente.</p>}
      <button type="button" className="btn btn-primary btn-sm" disabled={busy || selectedCount < 1} onClick={confirmImport}>Confirmar {selectedCount} productos</button>
    </div> : null}
    {history.length ? <div className="mt-5 border-t border-base-300 pt-4"><h4 className="text-sm font-semibold">Importaciones recientes</h4><div className="mt-2 space-y-2">{history.map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-base-100 p-2 text-xs"><div><b>{item.fileName}</b><div className="opacity-65">{summaryText(item.summary)} · estado: {item.status}</div></div>{item.status === "applied" && ((item.summary?.created || 0) + (item.summary?.updated || 0) > 0) ? <button type="button" className="btn btn-ghost btn-xs" disabled={busy} onClick={() => revertImport(item)}><RotateCcw className="h-3 w-3"/> Revertir</button> : null}</div>)}</div></div> : null}
  </section></div>;
}
