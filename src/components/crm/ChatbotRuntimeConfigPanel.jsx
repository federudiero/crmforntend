import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Power, RefreshCw, ShieldCheck } from "lucide-react";

const DEFAULTS = {
  revision: 0,
  flowId: "",
  version: "",
  defaultSellerUid: "",
  defaultSellerEmail: "",
  maxMessagesPerSession: 20,
  maxMessagesPerMinute: 10,
  maxSendAttempts: 3,
  requestedEnabled: false,
};

function editorValue(config = {}) {
  return {
    ...DEFAULTS,
    ...config,
    flowId: config.flowId || "",
    version: config.version || "",
    defaultSellerUid: config.defaultSellerUid || "",
    defaultSellerEmail: config.defaultSellerEmail || "",
  };
}

export default function ChatbotRuntimeConfigPanel({ api }) {
  const [data, setData] = useState(null);
  const [phoneId, setPhoneId] = useState("");
  const [form, setForm] = useState(DEFAULTS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const selectPhone = useCallback((id, source) => {
    setPhoneId(id);
    setForm(editorValue(source?.configs?.find((item) => item.phoneId === id)));
  }, []);

  const load = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      const response = await api.listChatbotRuntimeConfigs();
      setData(response);
      const ids = [...new Set([...(response.numbers || []).map((item) => item.id), ...(response.configs || []).map((item) => item.phoneId)])];
      const nextId = ids.includes(phoneId) ? phoneId : ids[0] || "";
      selectPhone(nextId, response);
    } catch (loadError) {
      setError(loadError?.message || "No se pudo cargar la preparación del piloto.");
    } finally {
      setBusy(false);
    }
  }, [api, phoneId, selectPhone]);

  useEffect(() => { load(); }, [load]);

  const flows = useMemo(() => (data?.flows || []).filter((flow) => flow.businessPhoneId === phoneId), [data?.flows, phoneId]);
  const selectedFlow = flows.find((flow) => flow.id === form.flowId);
  const vendors = data?.vendors || [];
  const selectedVendorKey = form.defaultSellerUid || form.defaultSellerEmail || "";

  const save = async () => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await api.updateChatbotRuntimeConfig({
        phoneId,
        expectedRevision: form.revision || 0,
        flowId: form.flowId,
        version: Number(form.version || selectedFlow?.publishedVersion),
        defaultSellerUid: form.defaultSellerUid,
        defaultSellerEmail: form.defaultSellerEmail,
        maxMessagesPerSession: Number(form.maxMessagesPerSession),
        maxMessagesPerMinute: Number(form.maxMessagesPerMinute),
        maxSendAttempts: Number(form.maxSendAttempts),
        requestedEnabled: form.requestedEnabled === true,
      });
      setForm(editorValue(response.config));
      setNotice(response.config?.enabled
        ? "Configuración guardada y habilitada por todos los controles del backend."
        : "Configuración guardada. La ejecución real continúa bloqueada por los controles del backend.");
      await load();
    } catch (saveError) {
      if (saveError?.status === 409) setError("La configuración cambió en otra sesión. Actualizá antes de volver a guardar.");
      else setError(saveError?.message || "No se pudo guardar la configuración.");
    } finally {
      setBusy(false);
    }
  };

  const checks = form.connectionStatus?.checks || {};
  return (
    <section className="rounded-2xl border border-warning/30 bg-warning/5 p-4 shadow-sm md:p-5" data-testid="chatbot-runtime-config">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 font-semibold"><Power className="h-5 w-5" /> Preparación del piloto por número</h3>
          <p className="mt-1 max-w-3xl text-xs opacity-70">La solicitud del frontend nunca activa el bot por sí sola. El backend exige flags, allowlist, token, flujo, WABA y verificación de conexión.</p>
        </div>
        <button type="button" className="btn btn-sm btn-outline" onClick={load} disabled={busy}><RefreshCw className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} /> Actualizar</button>
      </div>
      {error ? <div className="alert alert-error mt-4 text-sm"><AlertTriangle className="h-4 w-4" /><span>{error}</span></div> : null}
      {notice ? <div className="alert alert-success mt-4 text-sm"><CheckCircle2 className="h-4 w-4" /><span>{notice}</span></div> : null}
      {!phoneId && !busy ? <p className="mt-4 text-sm opacity-60">No hay números empresariales configurados.</p> : null}
      {phoneId ? <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="space-y-3">
          <label className="form-control"><span className="label-text text-xs">Número empresarial</span><select className="select select-bordered" value={phoneId} onChange={(event) => selectPhone(event.target.value, data)}>{[...new Set([...(data?.numbers || []).map((item) => item.id), ...(data?.configs || []).map((item) => item.phoneId)])].map((id) => <option key={id} value={id}>{data?.numbers?.find((item) => item.id === id)?.display || id}</option>)}</select></label>
          <label className="form-control"><span className="label-text text-xs">Flujo publicado</span><select className="select select-bordered" value={form.flowId} onChange={(event) => { const flow = flows.find((item) => item.id === event.target.value); setForm((current) => ({ ...current, flowId: event.target.value, version: flow?.publishedVersion || "" })); }}><option value="">Seleccionar</option>{flows.map((flow) => <option key={flow.id} value={flow.id}>{flow.name} · v{flow.publishedVersion}</option>)}</select></label>
          <label className="form-control"><span className="label-text text-xs">Vendedor responsable</span><select className="select select-bordered" value={selectedVendorKey} onChange={(event) => { const vendor = vendors.find((item) => (item.uid || item.email) === event.target.value); setForm((current) => ({ ...current, defaultSellerUid: vendor?.uid || "", defaultSellerEmail: vendor?.email || "" })); }}><option value="">Sin asignación automática</option>{vendors.map((vendor) => <option key={vendor.uid || vendor.email} value={vendor.uid || vendor.email}>{vendor.name || vendor.email}</option>)}</select></label>
          <div className="grid grid-cols-3 gap-2"><label className="form-control"><span className="label-text text-xs">Por sesión</span><input className="input input-bordered" type="number" min="1" max="100" value={form.maxMessagesPerSession} onChange={(event) => setForm((current) => ({ ...current, maxMessagesPerSession: event.target.value }))} /></label><label className="form-control"><span className="label-text text-xs">Por minuto</span><input className="input input-bordered" type="number" min="1" max="100" value={form.maxMessagesPerMinute} onChange={(event) => setForm((current) => ({ ...current, maxMessagesPerMinute: event.target.value }))} /></label><label className="form-control"><span className="label-text text-xs">Reintentos</span><input className="input input-bordered" type="number" min="1" max="5" value={form.maxSendAttempts} onChange={(event) => setForm((current) => ({ ...current, maxSendAttempts: event.target.value }))} /></label></div>
          <label className="flex items-center gap-3 rounded-xl border border-base-300 bg-base-100 p-3"><input type="checkbox" className="toggle toggle-warning" checked={form.requestedEnabled === true} onChange={(event) => setForm((current) => ({ ...current, requestedEnabled: event.target.checked }))} /><span className="text-sm"><b>Solicitar activación</b><br /><span className="text-xs opacity-65">No evita ningún control del backend.</span></span></label>
          <button type="button" className="btn btn-warning w-full" disabled={busy || !form.flowId || !form.version} onClick={save}><ShieldCheck className="h-4 w-4" /> Guardar con revisión {form.revision || 0}</button>
        </div>
        <div className="rounded-xl border border-base-300 bg-base-100 p-4">
          <div className="flex items-center justify-between gap-2"><h4 className="font-semibold">Controles efectivos</h4><span className={`badge ${form.enabled ? "badge-success" : "badge-error"}`}>{form.enabled ? "habilitado" : "bloqueado"}</span></div>
          <ul className="mt-3 space-y-2 text-xs">{Object.entries(checks).map(([key, ok]) => <li className="flex items-center justify-between gap-3" key={key}><span>{key}</span><span className={`badge badge-sm ${ok ? "badge-success" : "badge-ghost"}`}>{ok ? "OK" : "pendiente"}</span></li>)}</ul>
          {!Object.keys(checks).length ? <p className="mt-3 text-xs opacity-60">Guardá o actualizá para consultar el estado de preparación.</p> : null}
          <p className="mt-4 text-xs opacity-60">La verificación de conexión Meta es backend-only y no puede marcarse desde este panel.</p>
        </div>
      </div> : null}
    </section>
  );
}
