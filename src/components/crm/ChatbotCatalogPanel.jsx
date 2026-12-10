import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, BookOpen, FileUp, Plus, RefreshCw, Save, Trash2 } from "lucide-react";
import {
  assignChatbotCatalog, createChatbotCatalog, listChatbotCatalogs,
  listChatbotRuntimeConfigs, updateChatbotCatalog, previewChatbotCatalogQuote,
} from "../../services/crmManagement.js";
import CatalogPdfImporter from "./CatalogPdfImporter.jsx";

const INITIAL = { name: "", region: "Córdoba", priceType: "minorista", currency: "ARS", active: true, products: [] };
const makeRow = () => ({ sku: "", name: "", presentation: "", price: "", active: true });
// Datos de referencia minoristas Córdoba 2026 facilitados por el negocio; no implican stock ni vigencia futura.
const CORDOBA_REFERENCE = [
  ["LATEX-ECO-20", "Látex Económico", "20 L", 28000], ["LATEX-ECO-10", "Látex Económico", "10 L", 16000],
  ["LATEX-PREMIUM-20", "Látex Premium", "20 L", 34000], ["LATEX-PREMIUM-10", "Látex Premium", "10 L", 18000],
  ["LATEX-LAVABLE-20", "Látex Lavable", "20 L", 37000], ["LATEX-LAVABLE-10", "Látex Lavable", "10 L", 25000],
  ["LATEX-SUPERIOR-20", "Látex Superior", "20 L", 52000], ["LATEX-SUPERIOR-10", "Látex Superior", "10 L", 32000],
  ["LATEX-COLOR-20", "Látex Color", "20 L", 65000], ["LATEX-COLOR-10", "Látex Color", "10 L", 41000],
  ["LATEX-COLOR-4", "Látex Color", "4 L", 28000],
  ["MEM-LIQ-20", "Membrana Líquida", "20 L", 33000], ["MEM-LIQ-10", "Membrana Líquida", "10 L", 18000],
  ["MEM-PASTA-20", "Membrana en Pasta", "20 L", 39000], ["MEM-PASTA-10", "Membrana en Pasta", "10 L", 25000],
  ["MEM-POLI-20", "Membrana Poliuretánica", "20 L", 62000], ["MEM-CAUCHO-20", "Membrana de Caucho", "20 L", 62000],
  ["ENTONADOR", "Entonador", "Unidad", 2500],
  ["COMBO-ECO-RODILLO", "Combo Látex Eco y rodillo", "Combo", 29500],
  ["COMBO-ECO-RODILLO-ENDUIDO", "Combo Látex Eco, rodillo y enduido", "Combo", 31500],
  ["COMBO-ECO-COMPLETO", "Combo Látex Eco, rodillo, enduido y sellador", "Combo", 34000],
  ["COMBO-PREMIUM", "Combo Látex Premium, rodillo y enduido", "Combo", 38000],
  ["COMBO-LAVABLE", "Combo Látex Lavable, rodillo y enduido", "Combo", 42000],
  ["COMBO-SUPERIOR", "Combo Látex Superior, rodillo y enduido", "Combo", 55000],
  ["COMBO-MEM-LIQ", "Combo Membrana Líquida, rodillo y venda", "Combo", 40000],
  ["COMBO-MEM-PASTA", "Combo Membrana en Pasta, rodillo y venda", "Combo", 42500],
  ["COMBO-MEM-POLI", "Combo Membrana Poliuretánica, rodillo y venda", "Combo", 65000],
  ["COMBO-MEM-CAUCHO", "Combo Membrana de Caucho y rodillo", "Combo", 65000],
].map(([sku, name, presentation, price]) => ({ sku, name, presentation, price, active: true }));

export default function ChatbotCatalogPanel() {
  const [catalogs, setCatalogs] = useState([]);
  const [configuration, setConfiguration] = useState(null);
  const [catalogId, setCatalogId] = useState("");
  const [form, setForm] = useState(INITIAL);
  const [phoneId, setPhoneId] = useState("");
  const [assignmentId, setAssignmentId] = useState("");
  const [busy, setBusy] = useState(false);
  const [quoteSku, setQuoteSku] = useState("");
  const [quoteQuantity, setQuoteQuantity] = useState("1");
  const [quote, setQuote] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pdfImporterOpen, setPdfImporterOpen] = useState(false);

  const load = useCallback(async () => {
    setBusy(true);
    try {
      const [catalogResult, configResult] = await Promise.all([listChatbotCatalogs(), listChatbotRuntimeConfigs()]);
      setCatalogs(catalogResult.catalogs || []);
      setConfiguration(configResult);
      return { catalogs: catalogResult.catalogs || [], configuration: configResult };
    } catch (e) { setError(e.message || "No fue posible cargar los catálogos."); }
    finally { setBusy(false); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const current = catalogs.find((item) => item.id === catalogId);
  const phones = useMemo(() => configuration?.numbers || [], [configuration?.numbers]);
  const selectedConfig = useMemo(() => configuration?.configs?.find((c) => c.phoneId === phoneId), [configuration, phoneId]);
  useEffect(() => { if (!phoneId && phones.length) setPhoneId(phones[0].id); }, [phoneId, phones]);
  useEffect(() => { setAssignmentId(selectedConfig?.catalogId || ""); setQuote(null); setQuoteSku(""); }, [selectedConfig?.catalogId, phoneId]);

  function selectCatalog(id) {
    setCatalogId(id);
    const value = catalogs.find((item) => item.id === id);
    setForm(value ? { ...value, products: (value.products || []).map((p) => ({ ...p })) } : { ...INITIAL, products: [] });
    setError(""); setNotice("");
  }
  function patchRow(index, patch) {
    setForm((old) => ({ ...old, products: old.products.map((item, i) => i === index ? { ...item, ...patch } : item) }));
  }
  async function save() {
    setBusy(true); setError(""); setNotice("");
    try {
      const products = form.products.map((p) => ({ ...p, price: Number(p.price) }));
      const payload = { ...form, products };
      const result = catalogId
        ? await updateChatbotCatalog(catalogId, current.revision, payload)
        : await createChatbotCatalog(payload);
      await load();
      const saved = result.catalog;
      setCatalogId(saved.id); setForm({ ...saved, products: saved.products.map((p) => ({ ...p })) });
      setNotice("Catálogo guardado. Esto no activa el chatbot ni modifica el inventario.");
    } catch (e) { setError(e.status === 409 ? "El catálogo cambió en otra sesión. Actualizá antes de guardar." : (e.message || "No se pudo guardar.")); }
    finally { setBusy(false); }
  }
  async function refreshAfterImport() {
    const result = await load();
    const updated = result?.catalogs?.find((item) => item.id === catalogId);
    if (updated) setForm({ ...updated, products: (updated.products || []).map((product) => ({ ...product })) });
  }
  async function assign() {
    if (!phoneId) return;
    setBusy(true); setError(""); setNotice("");
    try {
      await assignChatbotCatalog(phoneId, assignmentId, selectedConfig?.revision || 0);
      await load();
      setQuote(null);
      setNotice("Catálogo asignado al número. No se habilitaron envíos ni cotizaciones automáticas.");
    } catch (e) { setError(e.status === 409 ? "La configuración cambió o el chatbot está activo. Actualizá y verificá." : (e.message || "No fue posible asignar.")); }
    finally { setBusy(false); }
  }
  const assignedCatalog = catalogs.find((item) => item.id === selectedConfig?.catalogId);
  const quoteProducts = (assignedCatalog?.products || []).filter((item) => item.active !== false);
  async function estimateQuote() {
    setBusy(true); setError(""); setQuote(null);
    try {
      const data = await previewChatbotCatalogQuote(phoneId,
        [{ sku: quoteSku, quantity: Number(quoteQuantity) }], assignedCatalog?.revision, assignedCatalog?.id);
      setQuote(data.quote || null);
    } catch (e) {
      setError(e.message || "No se pudo calcular la estimación.");
    } finally { setBusy(false); }
  }
  return <section className="space-y-5" data-testid="chatbot-catalog-panel">
    <div className="rounded-2xl border border-base-300 bg-base-100 p-4 md:p-5">
      <h2 className="flex items-center gap-2 text-xl font-bold"><BookOpen className="h-5 w-5"/> Catálogos comerciales</h2>
      <p className="mt-2 text-sm opacity-70">Cada número puede tener un catálogo diferente. Son precios configurables para uso comercial futuro, no cotizaciones automáticas ni confirmación de stock.</p>
      {error ? <div role="alert" className="alert alert-error mt-3"><AlertTriangle className="h-4 w-4" />{error}</div> : null}
      {notice ? <div role="status" className="alert alert-success mt-3">{notice}</div> : null}
      <div className="mt-4 grid gap-4 lg:grid-cols-[260px_1fr]">
        <aside className="space-y-2">
          <div className="flex gap-2"><button className="btn btn-sm btn-primary flex-1" onClick={() => selectCatalog("")}><Plus className="h-4 w-4"/> Nuevo</button><button className="btn btn-sm btn-outline" disabled={busy} onClick={load} aria-label="Actualizar"><RefreshCw className="h-4 w-4"/></button></div>
          {catalogs.map((c) => <button type="button" key={c.id} onClick={() => selectCatalog(c.id)} className={`w-full rounded-xl border p-3 text-left text-sm ${catalogId === c.id ? "border-primary bg-primary/5" : "border-base-300"}`}><b>{c.name}</b><div className="text-xs opacity-65">{c.region || "Sin región"} · {c.priceType} · {(c.products || []).length} productos</div></button>)}
          {!catalogs.length ? <p className="text-xs opacity-60">No hay catálogos creados.</p> : null}
        </aside>
        <div className="space-y-3">
          <div className="grid gap-3 md:grid-cols-3">
            <label className="form-control"><span className="label-text">Nombre del catálogo</span><input className="input input-bordered" maxLength={160} value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}/></label>
            <label className="form-control"><span className="label-text">Provincia / región</span><input className="input input-bordered" maxLength={100} value={form.region} onChange={(e) => setForm((f) => ({ ...f, region: e.target.value }))}/></label>
            <label className="form-control"><span className="label-text">Lista de precios</span><input className="input input-bordered" maxLength={100} value={form.priceType} onChange={(e) => setForm((f) => ({ ...f, priceType: e.target.value }))}/></label>
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="checkbox checkbox-sm" checked={form.active} onChange={(e) => setForm((f) => ({ ...f, active: e.target.checked }))}/> Catálogo activo para asignación</label>
          <div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">Productos ({form.products.length})</h3><button className="btn btn-sm btn-outline" disabled={form.products.length >= 150} onClick={() => setForm((f) => ({ ...f, products: [...f.products, makeRow()] }))}><Plus className="h-4 w-4"/> Producto</button><button type="button" className="btn btn-sm btn-primary" disabled={!current} title={!current ? "Guardá primero el catálogo" : "Analizar un catálogo PDF"} onClick={() => setPdfImporterOpen(true)}><FileUp className="h-4 w-4"/> Importar desde PDF</button><button className="btn btn-sm btn-outline" disabled={form.products.length > 0} onClick={() => setForm((f) => ({ ...f, name: "Hogarcril minorista Córdoba 2026", region: "Córdoba", priceType: "minorista", products: CORDOBA_REFERENCE.map((p) => ({ ...p })) }))}>Cargar referencia 2026 (predefinida)</button></div>
          <p className="text-xs opacity-65">La referencia predefinida usa valores cargados en código y no analiza archivos. Para datos reales, utilizá “Importar desde PDF”. Ninguna opción modifica stock ni costos de envío.</p>
          <div className="max-h-[440px] space-y-2 overflow-auto">
            {form.products.map((row, i) => <div key={`${catalogId}-${i}`} className="grid gap-2 rounded-lg border border-base-300 p-2 sm:grid-cols-[1fr_1.5fr_1fr_110px_auto]">
              <input className="input input-bordered input-sm w-full" aria-label={`SKU ${i+1}`} placeholder="SKU" value={row.sku} onChange={(e) => patchRow(i, { sku: e.target.value })}/>
              <input className="input input-bordered input-sm w-full" aria-label={`Nombre producto ${i+1}`} placeholder="Producto" value={row.name} onChange={(e) => patchRow(i, { name: e.target.value })}/>
              <input className="input input-bordered input-sm w-full" aria-label={`Presentación ${i+1}`} placeholder="Presentación" value={row.presentation} onChange={(e) => patchRow(i, { presentation: e.target.value })}/>
              <input className="input input-bordered input-sm w-full" aria-label={`Precio ${i+1}`} type="number" min="0" step="1" value={row.price} onChange={(e) => patchRow(i, { price: e.target.value })}/>
              <div className="flex items-center gap-1"><input type="checkbox" className="checkbox checkbox-sm" aria-label={`Activo ${i+1}`} checked={row.active} onChange={(e) => patchRow(i, { active: e.target.checked })}/><button type="button" className="btn btn-ghost btn-xs text-error" aria-label={`Eliminar producto ${i+1}`} onClick={() => setForm((f) => ({ ...f, products: f.products.filter((_, index) => index !== i) }))}><Trash2 className="h-4 w-4"/></button></div>
            </div>)}
          </div>
          <button type="button" className="btn btn-primary" disabled={busy || !form.name.trim()} onClick={save}><Save className="h-4 w-4"/> {catalogId ? "Guardar cambios" : "Crear catálogo"}</button>
          {current ? <CatalogPdfImporter open={pdfImporterOpen} catalog={current} onClose={() => setPdfImporterOpen(false)} onChanged={refreshAfterImport}/> : <p className="rounded-lg border border-dashed border-base-300 p-3 text-xs opacity-65">Guardá primero el catálogo para habilitar la importación desde PDF.</p>}
        </div>
      </div>
    </div>
    <div className="rounded-2xl border border-base-300 bg-base-100 p-4 md:p-5">
      <h3 className="font-semibold">Asignar catálogo a número de WhatsApp</h3>
      <p className="mt-1 text-xs opacity-65">Independiente de la activación del bot. Requiere que el número exista y que su ejecución esté desactivada.</p>
      <div className="mt-3 grid gap-3 md:grid-cols-[1fr_1fr_auto]">
        <label className="form-control"><span className="label-text">Número empresarial</span><select className="select select-bordered" value={phoneId} onChange={(e) => setPhoneId(e.target.value)}><option value="">Seleccionar</option>{phones.map((p) => <option key={p.id} value={p.id}>{p.display}</option>)}</select></label>
        <label className="form-control"><span className="label-text">Catálogo asignado</span><select className="select select-bordered" value={assignmentId} onChange={(e) => setAssignmentId(e.target.value)}><option value="">Sin catálogo</option>{catalogs.filter((c) => c.active).map((c) => <option key={c.id} value={c.id}>{c.name} · {c.region}</option>)}</select></label>
        <button className="btn btn-primary self-end" type="button" disabled={busy || !phoneId || assignmentId === (selectedConfig?.catalogId || "")} onClick={assign}>Guardar asignación</button>
      </div>
    </div>
    <div className="rounded-2xl border border-base-300 bg-base-100 p-4 md:p-5" data-testid="chatbot-catalog-quote-preview">
      <h3 className="font-semibold">Probar precios del catálogo asignado</h3>
      <p className="mt-1 text-sm opacity-70">Vista previa administrativa de un producto. No consulta stock, no calcula envío ni crea un pedido.</p>
      {!assignedCatalog ? <p className="mt-3 text-sm opacity-60">Asigná primero un catálogo activo al número seleccionado.</p> : <>
        <p className="mt-2 text-xs opacity-70">{assignedCatalog.name} · Revisión {assignedCatalog.revision} · {assignedCatalog.region}</p>
        <div className="mt-3 grid gap-3 md:grid-cols-[2fr_1fr_auto]">
          <label className="form-control"><span className="label-text">Producto</span><select className="select select-bordered" value={quoteSku} onChange={(e) => { setQuoteSku(e.target.value); setQuote(null); }}><option value="">Seleccionar producto</option>{quoteProducts.map((product) => <option key={product.sku} value={product.sku}>{product.name} · {product.presentation} · ${product.price}</option>)}</select></label>
          <label className="form-control"><span className="label-text">Cantidad</span><input type="number" min="1" max="10000" step="1" className="input input-bordered" value={quoteQuantity} onChange={(e) => { setQuoteQuantity(e.target.value); setQuote(null); }}/></label>
          <button type="button" className="btn btn-outline self-end" disabled={busy || !phoneId || !quoteSku || !Number.isSafeInteger(Number(quoteQuantity)) || Number(quoteQuantity) < 1 || Number(quoteQuantity) > 10000} onClick={estimateQuote}>Calcular estimación</button>
        </div>
      </>}
      {quote ? <div className="mt-4 rounded-xl border border-base-300 bg-base-200 p-3" role="status">
        <p className="font-semibold">Subtotal estimado: {new Intl.NumberFormat("es-AR", { style: "currency", currency: quote.currency || "ARS", maximumFractionDigits: 0 }).format(quote.subtotal)}</p>
        <p className="mt-1 text-sm">{quote.items.map((item) => `${item.quantity} × ${item.name} (${item.presentation})`).join("; ")}</p>
        <p className="mt-2 text-xs opacity-70">{quote.warning}</p>
      </div> : null}
    </div>
  </section>;
}
