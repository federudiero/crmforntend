import { useEffect, useState } from "react";
import { Bot, Calculator, RotateCcw, Send, ShieldCheck, UserRound } from "lucide-react";

const TERMINAL_STATES = new Set(["READY_FOR_HUMAN", "COMPLETED", "CANCELLED", "ERROR"]);

function formatMoney(value, currency = "ARS") {
  return new Intl.NumberFormat("es-AR", { style: "currency", currency, maximumFractionDigits: 0 }).format(Number(value) || 0);
}

function MessageBubble({ message }) {
  const customer = message.kind === "customer";
  return (
    <div className={`chat ${customer ? "chat-end" : "chat-start"}`}>
      <div className="chat-image avatar placeholder">
        <div className={`w-8 rounded-full ${customer ? "bg-secondary text-secondary-content" : "bg-success text-success-content"}`}>
          {customer ? <UserRound className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
        </div>
      </div>
      <div className={`chat-bubble whitespace-pre-wrap text-sm ${customer ? "chat-bubble-secondary" : "bg-base-100 text-base-content shadow-sm"}`}>
        {message.body}
      </div>
      <div className="chat-footer text-[10px] opacity-60">{customer ? "Cliente simulado" : "Asistente"}</div>
    </div>
  );
}

function QuoteCard({ quote }) {
  if (!quote) return null;
  return (
    <section className="rounded-2xl border border-success/30 bg-success/5 p-4" aria-label="Presupuesto simulado">
      <div className="flex items-center justify-between gap-3">
        <h4 className="flex items-center gap-2 font-semibold"><Calculator className="h-5 w-5 text-success" /> Presupuesto estimado</h4>
        <span className="badge badge-success badge-outline">{quote.currency}</span>
      </div>
      <div className="mt-3 overflow-x-auto">
        <table className="table table-sm">
          <thead><tr><th>Producto</th><th>Presentación</th><th className="text-right">Cantidad</th><th className="text-right">Unitario</th><th className="text-right">Subtotal</th></tr></thead>
          <tbody>
            {(quote.items || []).map((item) => (
              <tr key={item.sku}>
                <td><span className="font-medium">{item.productName}</span><span className="block font-mono text-[10px] opacity-60">{item.sku}</span></td>
                <td>{item.presentation || "—"}</td>
                <td className="text-right">{item.quantity}</td>
                <td className="text-right">{formatMoney(item.unitPrice, quote.currency)}</td>
                <td className="text-right font-semibold">{formatMoney(item.lineTotal, quote.currency)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot><tr><th colSpan={4}>Subtotal general</th><th className="text-right text-base">{formatMoney(quote.subtotal, quote.currency)}</th></tr></tfoot>
        </table>
      </div>
      <p className="mt-3 text-xs opacity-70">No incluye envío. Stock, disponibilidad, condiciones y total final requieren verificación del vendedor.</p>
    </section>
  );
}

export default function ChatbotSimulator({ assistant, draft, api }) {
  const hasPublishedVersion = Number(assistant?.publishedVersion) > 0;
  const [source, setSource] = useState(hasPublishedVersion ? "published" : "draft");
  const [responses, setResponses] = useState([]);
  const [simulation, setSimulation] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [textValue, setTextValue] = useState("");
  const [listValue, setListValue] = useState("");
  const [location, setLocation] = useState({ latitude: "", longitude: "", name: "" });
  const [contact, setContact] = useState({ phone: "", name: "" });

  const reset = () => {
    setResponses([]);
    setSimulation(null);
    setError("");
    setTextValue("");
    setListValue("");
    setLocation({ latitude: "", longitude: "", name: "" });
    setContact({ phone: "", name: "" });
  };

  useEffect(() => {
    setSource(Number(assistant?.publishedVersion) > 0 ? "published" : "draft");
    setResponses([]);
    setSimulation(null);
    setError("");
  }, [assistant?.id, assistant?.publishedVersion]);

  const changeSource = (nextSource) => {
    setSource(nextSource);
    reset();
  };

  const runSimulation = async (nextResponses) => {
    if (!assistant?.id) return;
    setBusy(true);
    setError("");
    try {
      const response = await api.simulateChatbotAssistant({
        flowId: assistant.id,
        source,
        version: source === "published" ? assistant.publishedVersion : null,
        responses: nextResponses,
        draft: source === "draft" ? draft : null,
      });
      setSimulation(response.simulation || null);
      setResponses(nextResponses);
      setTextValue("");
      setListValue("");
      setLocation({ latitude: "", longitude: "", name: "" });
      setContact({ phone: "", name: "" });
    } catch (requestError) {
      setError(requestError?.message || "No se pudo ejecutar la simulación aislada.");
    } finally {
      setBusy(false);
    }
  };

  const submit = (value, display = null) => {
    if (busy || TERMINAL_STATES.has(simulation?.state?.status)) return;
    const shown = display ?? (typeof value === "object" ? JSON.stringify(value) : String(value ?? "Omitido"));
    runSimulation([...responses, { value, display: shown }]);
  };

  const currentQuestion = simulation?.currentQuestion || null;
  const terminal = TERMINAL_STATES.has(simulation?.state?.status);
  const humanKeyword = simulation?.humanKeyword || "";

  const submitCurrent = () => {
    if (!currentQuestion) return;
    if (currentQuestion.type === "number") return submit(textValue, textValue);
    if (currentQuestion.type === "list") {
      const selected = currentQuestion.options?.find((option) => option.value === listValue);
      return submit(listValue, selected?.label || listValue);
    }
    if (currentQuestion.type === "location") {
      return submit({ latitude: Number(location.latitude), longitude: Number(location.longitude), name: location.name }, location.name || `${location.latitude}, ${location.longitude}`);
    }
    if (currentQuestion.type === "contact") {
      return submit({ phone: contact.phone, name: contact.name }, [contact.name, contact.phone].filter(Boolean).join(" · "));
    }
    return submit(textValue, textValue);
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-success/30 bg-base-100 shadow-sm" data-testid="assistant-simulator">
      <div className="border-b border-success/20 bg-success/10 p-4 md:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-success"><ShieldCheck className="h-4 w-4" /> Modo simulación — no envía mensajes reales</p>
            <h3 className="mt-2 text-lg font-bold">Probar asistente</h3>
            <p className="mt-1 text-sm opacity-70">Conversación aislada con el motor y cotizador del backend. No crea pedidos, oportunidades ni sesiones productivas.</p>
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={reset} disabled={busy}><RotateCcw className="h-4 w-4" /> Reiniciar simulación</button>
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <label className="form-control min-w-64">
            <span className="label-text mb-1 text-xs font-medium">Definición a probar</span>
            <select className="select select-bordered select-sm" value={source} onChange={(event) => changeSource(event.target.value)} disabled={busy}>
              {hasPublishedVersion ? <option value="published">Versión publicada v{assistant.publishedVersion}</option> : null}
              <option value="draft">Borrador actual{assistant.revision ? ` · revisión ${assistant.revision}` : ""}</option>
            </select>
          </label>
          {simulation?.source ? <span className={`badge ${simulation.source.type === "published" ? "badge-success" : "badge-warning"}`}>{simulation.source.label}</span> : null}
          {simulation?.catalog?.id ? <span className="badge badge-outline">{simulation.catalog.name} · {simulation.catalog.activeProductCount} productos</span> : null}
        </div>
      </div>

      {(simulation?.warnings || []).map((warning) => <div key={warning} className="alert alert-warning m-4 text-sm"><span>{warning}</span></div>)}
      {error ? <div className="alert alert-error m-4 text-sm"><span>{error}</span></div> : null}

      <div className="min-h-80 max-h-[36rem] overflow-y-auto bg-[#efeae2] p-4 dark:bg-base-300/70">
        {!simulation ? (
          <div className="flex min-h-72 flex-col items-center justify-center gap-3 text-center">
            <Bot className="h-12 w-12 text-success/40" />
            <p className="max-w-lg text-sm opacity-70">Iniciá una sesión nueva para recorrer exactamente el asistente seleccionado. Cada respuesta se recalcula desde cero en memoria.</p>
            <button type="button" className="btn btn-success btn-sm" onClick={() => runSimulation([])} disabled={busy}>{busy ? <span className="loading loading-spinner loading-xs" /> : null} Iniciar simulación</button>
          </div>
        ) : (simulation.transcript || []).map((message) => <MessageBubble key={message.id} message={message} />)}
      </div>

      {simulation ? <div className="space-y-4 border-t border-base-300 p-4 md:p-5">
        <QuoteCard quote={simulation.quote} />

        {!terminal && currentQuestion ? <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="badge badge-outline">{simulation.state.status}</span>
            {humanKeyword ? <button type="button" className="btn btn-warning btn-outline btn-sm" onClick={() => submit(humanKeyword, "Solicitar asesor")} disabled={busy}><UserRound className="h-4 w-4" /> Hablar con un vendedor</button> : null}
          </div>

          {currentQuestion.type === "buttons" ? <div className="flex flex-wrap gap-2">
            {(currentQuestion.options || []).map((option) => <button key={option.id} type="button"
              className={`btn btn-sm ${option.value === "confirmar_pedido" ? "btn-success" : "btn-outline"}`}
              onClick={() => submit(option.value, option.label)} disabled={busy}>{option.label || option.value}</button>)}
          </div> : currentQuestion.type === "list" ? <select className="select select-bordered w-full" value={listValue} onChange={(event) => setListValue(event.target.value)} disabled={busy}>
            <option value="">Seleccioná una opción</option>
            {(currentQuestion.options || []).map((option) => <option key={option.id} value={option.value}>{option.label || option.value}</option>)}
          </select> : currentQuestion.type === "location" ? <div className="grid gap-2 sm:grid-cols-3">
            <input className="input input-bordered" type="number" step="any" value={location.latitude} onChange={(event) => setLocation((current) => ({ ...current, latitude: event.target.value }))} placeholder="Latitud" disabled={busy} />
            <input className="input input-bordered" type="number" step="any" value={location.longitude} onChange={(event) => setLocation((current) => ({ ...current, longitude: event.target.value }))} placeholder="Longitud" disabled={busy} />
            <input className="input input-bordered" value={location.name} onChange={(event) => setLocation((current) => ({ ...current, name: event.target.value }))} placeholder="Nombre opcional" disabled={busy} />
          </div> : currentQuestion.type === "contact" ? <div className="grid gap-2 sm:grid-cols-2">
            <input className="input input-bordered" value={contact.phone} onChange={(event) => setContact((current) => ({ ...current, phone: event.target.value }))} placeholder="Teléfono" disabled={busy} />
            <input className="input input-bordered" value={contact.name} onChange={(event) => setContact((current) => ({ ...current, name: event.target.value }))} placeholder="Nombre opcional" disabled={busy} />
          </div> : <input className="input input-bordered w-full" type={currentQuestion.type === "number" ? "number" : "text"} value={textValue} onChange={(event) => setTextValue(event.target.value)} placeholder="Respuesta simulada" disabled={busy} onKeyDown={(event) => { if (event.key === "Enter") submitCurrent(); }} />}

          {currentQuestion.type !== "buttons" ? <div className="flex justify-end"><button type="button" className="btn btn-success btn-sm" onClick={submitCurrent} disabled={busy || (currentQuestion.type === "list" && !listValue)}>{busy ? <span className="loading loading-spinner loading-xs" /> : <Send className="h-4 w-4" />} Responder</button></div> : null}
        </div> : null}

        {terminal ? <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 text-sm">
          <div className="flex flex-wrap items-center gap-2"><span className="badge badge-primary">{simulation.state.status}</span>{simulation.state.transferReason ? <span className="badge badge-outline">{simulation.state.transferReason}</span> : null}</div>
          {simulation.state.orderConfirmed === true ? <p className="mt-2 font-semibold text-success">Confirmación explícita simulada. No se creó ningún pedido productivo.</p> : null}
          <p className="mt-2 opacity-70">La derivación es solamente visual: no otorga permisos, no asigna vendedores reales y no envía mensajes.</p>
        </div> : null}
      </div> : null}
    </section>
  );
}
