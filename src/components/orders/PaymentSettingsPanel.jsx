import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Save } from "lucide-react";
import { getPaymentSettings, updatePaymentSettings } from "../../services/orderManagement.js";
import { basisPointsToPercent, newRequestId, percentInputToBasisPoints } from "../../lib/orders.js";

const EDITABLE_METHODS = ["bank_transfer_surcharge", "card"];

export default function PaymentSettingsPanel() {
  const [settings, setSettings] = useState(null);
  const [values, setValues] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const result = await getPaymentSettings();
      setSettings(result.settings);
      setValues(Object.fromEntries(EDITABLE_METHODS.map((id) => [id, basisPointsToPercent(result.settings.methods[id].surchargeBasisPoints)])));
    } catch (loadError) {
      setError(loadError?.message || "No se pudo cargar la configuración de cobros.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const save = async (event) => {
    event.preventDefault();
    const parsed = Object.fromEntries(EDITABLE_METHODS.map((id) => [id, percentInputToBasisPoints(values[id])]));
    if (Object.values(parsed).some((value) => value === null)) {
      setError("Ingresá porcentajes entre 0 y 100, con hasta dos decimales.");
      return;
    }
    setSaving(true); setError(""); setMessage("");
    try {
      const result = await updatePaymentSettings({
        requestId: newRequestId(),
        expectedRevision: settings.revision,
        methods: Object.fromEntries(EDITABLE_METHODS.map((id) => [id, { surchargeBasisPoints: parsed[id] }])),
      });
      setSettings(result.settings);
      setValues(Object.fromEntries(EDITABLE_METHODS.map((id) => [id, basisPointsToPercent(result.settings.methods[id].surchargeBasisPoints)])));
      setMessage("Porcentajes actualizados. Los pedidos ya creados conservan su snapshot histórico.");
    } catch (saveError) {
      setError(saveError?.code === "REVISION_CONFLICT" ? "Otro administrador modificó la configuración. Actualizá antes de volver a guardar." : saveError?.message || "No se pudo guardar la configuración.");
      if (saveError?.code === "REVISION_CONFLICT") await load();
    } finally { setSaving(false); }
  };

  return <div className="space-y-5" data-testid="payment-settings-panel">
    <header><p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Gestión de pedidos</p><h2 className="mt-1 text-2xl font-bold">Configuración de cobros</h2><p className="mt-1 text-sm opacity-65">Los porcentajes se aplican en el backend y quedan congelados en cada pedido.</p></header>
    {error ? <div role="alert" className="alert alert-error"><span>{error}</span></div> : null}{message ? <div role="status" className="alert alert-success"><span>{message}</span></div> : null}
    {loading && !settings ? <div className="grid min-h-48 place-items-center"><span className="loading loading-spinner loading-lg" /></div> : settings ? <form onSubmit={save} className="space-y-5 rounded-2xl border border-base-300 bg-base-100 p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3"><div><h3 className="font-semibold">Medios habilitados</h3><p className="text-xs opacity-60">Revisión {settings.revision}</p></div><button type="button" className="btn btn-sm btn-ghost" onClick={load} disabled={loading || saving}><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Actualizar</button></div>
      <div className="grid gap-4 md:grid-cols-2">{Object.values(settings.methods).map((method) => <label key={method.id} className="form-control rounded-xl border border-base-300 p-4"><span className="font-medium">{method.label}</span><span className="mb-2 text-xs opacity-60">{method.configurable ? "Recargo configurable" : "Sin recargo · valor fijo"}</span><div className="join"><input aria-label={`Porcentaje ${method.label}`} className="input input-bordered join-item w-full" inputMode="decimal" disabled={!method.configurable || saving} value={method.configurable ? values[method.id] ?? "" : "0"} onChange={(event) => setValues((current) => ({ ...current, [method.id]: event.target.value }))} /><span className="join-item grid place-items-center border border-base-300 px-4">%</span></div></label>)}</div>
      <div className="flex justify-end"><button type="submit" className="btn btn-primary" disabled={saving || loading}><Save className="h-4 w-4" /> {saving ? "Guardando…" : "Guardar porcentajes"}</button></div>
    </form> : null}
  </div>;
}
