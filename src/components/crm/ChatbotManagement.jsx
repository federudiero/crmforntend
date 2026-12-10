import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Clock3,
  Copy,
  FileClock,
  GitBranch,
  BookOpen,
  Plus,
  PlayCircle,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import {
  appendQuestion,
  createEmptyChatbotFlow,
  duplicateQuestion,
  formatChatbotDate,
  issuesForQuestion,
  moveQuestion,
  normalizeFlowForEditor,
  removeQuestion,
} from "../../lib/chatbotEditor.js";
import { createPintureriaFlowTemplate } from "../../lib/pintureriaFlowTemplate.js";
import { createCatalogSalesFlowTemplate } from "../../lib/catalogSalesFlowTemplate.js";
import ChatbotQuestionEditor from "./ChatbotQuestionEditor.jsx";
import ChatbotSimulator from "./ChatbotSimulator.jsx";
import ChatbotRuntimeConfigPanel from "./ChatbotRuntimeConfigPanel.jsx";

function statusTone(status) {
  if (status === "published") return "badge-success";
  if (status === "deleted") return "badge-error";
  return "badge-warning";
}

function ValidationPanel({ validation, onFocusIssue }) {
  if (!validation) return null;
  const errors = validation.errors || [];
  const warnings = validation.warnings || [];
  return (
    <section className={`rounded-2xl border p-4 ${errors.length ? "border-error/40 bg-error/5" : "border-success/40 bg-success/5"}`}>
      <div className="flex items-center gap-2">
        {errors.length ? <AlertTriangle className="h-5 w-5 text-error" /> : <CheckCircle2 className="h-5 w-5 text-success" />}
        <h3 className="font-semibold">{errors.length ? `${errors.length} error${errors.length === 1 ? "" : "es"}` : "Flujo válido"}</h3>
        {warnings.length ? <span className="badge badge-warning badge-sm">{warnings.length} advertencia{warnings.length === 1 ? "" : "s"}</span> : null}
      </div>
      {errors.length ? (
        <ul className="mt-3 space-y-2 text-sm">
          {errors.map((item, index) => (
            <li key={`${item.path}-${item.code}-${index}`}>
              <button type="button" className="text-left text-error hover:underline" onClick={() => onFocusIssue(item)}>
                <span className="font-mono text-xs">{item.path}</span> · {item.message}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {warnings.length ? (
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-warning">
          {warnings.map((item, index) => <li key={`${item.path}-${item.code}-${index}`}>{item.path}: {item.message}</li>)}
        </ul>
      ) : null}
    </section>
  );
}

function FlowMap({ flow }) {
  const labelById = new Map((flow.questions || []).map((question, index) => [question.id, `${index + 1}. ${question.prompt || question.key || question.id}`]));
  return (
    <section className="rounded-2xl border border-base-300 bg-base-100 p-4 shadow-sm">
      <h3 className="flex items-center gap-2 font-semibold"><GitBranch className="h-5 w-5 text-primary" /> Vista previa del recorrido</h3>
      <div className="mt-3 space-y-2">
        {(flow.questions || []).map((question, index) => (
          <div key={question.id} className="rounded-xl bg-base-200 p-3 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="badge badge-primary badge-sm">{index + 1}</span>
              <span className="font-medium">{question.prompt || "Pregunta sin completar"}</span>
              {flow.startQuestionId === question.id ? <span className="badge badge-outline badge-sm">Inicio</span> : null}
            </div>
            <p className="mt-2 text-xs opacity-65">
              Destino general: {question.nextQuestionId ? labelById.get(question.nextQuestionId) || question.nextQuestionId : "Finalizar"}
              {(question.branches || []).length ? ` · ${question.branches.length} bifurcación(es)` : ""}
              {(question.options || []).some((option) => option.nextQuestionId) ? " · opciones con destino propio" : ""}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function ChatbotManagement({ api }) {
  const [flows, setFlows] = useState([]);
  const [editor, setEditor] = useState(null);
  const [versions, setVersions] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingFlow, setLoadingFlow] = useState(false);
  const [busyAction, setBusyAction] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [validation, setValidation] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [isNew, setIsNew] = useState(false);
  const [conflict, setConflict] = useState(null);
  const [catalogChoices, setCatalogChoices] = useState([]);
  const [selectedCatalogPhone, setSelectedCatalogPhone] = useState("");
  const [activeAssistantView, setActiveAssistantView] = useState("configure");

  const loadFlows = useCallback(async () => {
    setLoadingList(true);
    try {
      const response = await api.listChatbotFlows(false);
      setFlows(response.flows || []);
      return response.flows || [];
    } catch (loadError) {
      setError(loadError?.message || "No se pudieron cargar los flujos.");
      return [];
    } finally {
      setLoadingList(false);
    }
  }, [api]);

  const loadVersions = useCallback(async (flowId) => {
    if (!flowId) {
      setVersions([]);
      return;
    }
    try {
      const response = await api.listChatbotFlowVersions(flowId);
      setVersions(response.versions || []);
    } catch (loadError) {
      setError(loadError?.message || "No se pudo cargar el historial.");
    }
  }, [api]);

  const applyServerFlow = useCallback((flow) => {
    setEditor({ ...flow, draft: normalizeFlowForEditor(flow.draft) });
    setIsNew(false);
    setDirty(false);
    setValidation(null);
    setConflict(null);
  }, []);

  const openFlow = useCallback(async (flowId) => {
    setLoadingFlow(true);
    setError("");
    setNotice("");
    try {
      const response = await api.getChatbotFlow(flowId);
      applyServerFlow(response.flow);
      await loadVersions(flowId);
    } catch (loadError) {
      setError(loadError?.message || "No se pudo abrir el flujo.");
    } finally {
      setLoadingFlow(false);
    }
  }, [api, applyServerFlow, loadVersions]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const rows = await loadFlows();
      if (!cancelled && rows[0]?.id) await openFlow(rows[0].id);
    })();
    return () => { cancelled = true; };
  }, [loadFlows, openFlow]);

  const draft = editor?.draft || null;
  const validationErrors = validation?.errors || [];
  const selectedId = editor?.id || null;

  const updateDraft = (next) => {
    setEditor((current) => {
      if (!current) return current;
      const currentDraft = current.draft;
      const nextDraft = typeof next === "function" ? next(currentDraft) : next;
      return { ...current, draft: normalizeFlowForEditor(nextDraft) };
    });
    setDirty(true);
    setValidation(null);
    setNotice("");
  };

  const updateMetadata = (values) => {
    setEditor((current) => current ? { ...current, ...values } : current);
    setDirty(true);
    setNotice("");
  };

  const handleError = (requestError, fallback) => {
    if (requestError?.status === 409) {
      setConflict({ currentRevision: requestError?.details?.currentRevision || null });
      setError("El flujo cambió en otra sesión. Tus cambios locales no se sobrescribieron.");
      return;
    }
    if (requestError?.details?.errors) {
      setValidation({
        valid: false,
        errors: requestError.details.errors,
        warnings: requestError.details.warnings || [],
      });
    }
    setError(requestError?.message || fallback);
  };

  const validateDraft = async () => {
    if (!draft) return null;
    setBusyAction("validate");
    setError("");
    try {
      const response = await api.validateChatbotFlow(draft);
      setValidation(response.chatbot);
      if (response.chatbot?.valid) setNotice("El backend validó el flujo correctamente.");
      return response.chatbot;
    } catch (requestError) {
      handleError(requestError, "No se pudo validar el flujo.");
      return null;
    } finally {
      setBusyAction("");
    }
  };

  const refreshAfterMutation = async (flow) => {
    applyServerFlow(flow);
    await Promise.all([loadFlows(), loadVersions(flow.id)]);
  };

  const save = async () => {
    if (!editor || !draft) return;
    setBusyAction("save");
    setError("");
    setNotice("");
    try {
      const validationResponse = await api.validateChatbotFlow(draft);
      setValidation(validationResponse.chatbot);
      if (!validationResponse.chatbot?.valid) {
        setError("Corregí los errores antes de guardar.");
        return;
      }
      const response = isNew
        ? await api.createChatbotFlow(draft, editor.businessPhoneId || "")
        : await api.updateChatbotFlow(editor.id, editor.revision, draft, editor.businessPhoneId || "");
      await refreshAfterMutation(response.flow);
      setNotice(isNew ? "Flujo creado como borrador." : "Borrador actualizado.");
    } catch (requestError) {
      handleError(requestError, "No se pudo guardar el flujo.");
    } finally {
      setBusyAction("");
    }
  };

  const createNew = () => {
    setActiveAssistantView("configure");
    setEditor({
      id: null,
      status: "draft",
      runtimeEnabled: false,
      revision: null,
      businessPhoneId: null,
      publishedVersion: null,
      versionCount: 0,
      hasUnpublishedChanges: true,
      draft: createEmptyChatbotFlow(),
    });
    setVersions([]);
    setIsNew(true);
    setDirty(true);
    setValidation(null);
    setError("");
    setNotice("Completá y validá el flujo antes de crearlo.");
    setConflict(null);
  };

  const createFromPintureriaTemplate = () => {
    if (dirty && !window.confirm("Hay cambios sin guardar. ¿Descartarlos y crear un borrador desde la plantilla de pinturería?")) return;
    setEditor({
      id: null,
      status: "draft",
      runtimeEnabled: false,
      revision: null,
      businessPhoneId: null,
      publishedVersion: null,
      versionCount: 0,
      hasUnpublishedChanges: true,
      draft: createPintureriaFlowTemplate(),
    });
    setVersions([]);
    setIsNew(true);
    setDirty(true);
    setValidation(null);
    setError("");
    setNotice("Plantilla de pinturería cargada localmente. Revisá las preguntas, validá y guardá como borrador. No se enviaron mensajes ni se modificaron flujos existentes.");
    setConflict(null);
    setActiveAssistantView("configure");
  };

  const loadCatalogChoices = async () => {
    setBusyAction("catalogs");
    setError("");
    try {
      const [catalogResponse, configResponse] = await Promise.all([api.listChatbotCatalogs(), api.listChatbotRuntimeConfigs()]);
      const catalogs = catalogResponse.catalogs || [];
      const configs = configResponse.configs || [];
      const available = configs.filter((entry) => entry.catalogId).map((entry) => ({
        phoneId: entry.phoneId, catalog: catalogs.find((catalog) => catalog.id === entry.catalogId && catalog.active),
      })).filter((entry) => entry.catalog);
      setCatalogChoices(available);
      setSelectedCatalogPhone(available[0]?.phoneId || "");
      if (!available.length) setError("Primero asigná un catálogo activo a un número en Catálogos por número.");
    } catch (e) { setError(e.message || "No se pudieron consultar los catálogos."); }
    finally { setBusyAction(""); }
  };

  const createFromCatalogTemplate = () => {
    const selected = catalogChoices.find((item) => item.phoneId === selectedCatalogPhone);
    if (!selected) return;
    if (dirty && !window.confirm("Hay cambios sin guardar. ¿Descartarlos para crear una plantilla de catálogo?")) return;
    try {
      const flow = createCatalogSalesFlowTemplate(selected.catalog, selected.phoneId);
      setEditor({ id: null, status: "draft", runtimeEnabled: false, revision: null,
        businessPhoneId: selected.phoneId, publishedVersion: null, versionCount: 0,
        hasUnpublishedChanges: true, draft: flow });
      setVersions([]); setIsNew(true); setDirty(true); setValidation(null); setConflict(null); setError("");
      setNotice("Flujo con SKU reales generado. Es una solicitud de un solo producto; el subtotal es estimativo y será verificado en backend. Revisá, validá y guardá.");
      setActiveAssistantView("configure");
    } catch (e) { setError(e.message || "No se pudo generar el flujo."); }
  };

  const publish = async () => {
    if (!editor?.id || dirty) return;
    if (!window.confirm("¿Publicar un snapshot de este borrador? Seguirá deshabilitado para WhatsApp.")) return;
    setBusyAction("publish");
    setError("");
    try {
      const response = await api.publishChatbotFlow(editor.id, editor.revision);
      await refreshAfterMutation(response.flow);
      setNotice(`Versión ${response.version} publicada. La ejecución real continúa deshabilitada.`);
    } catch (requestError) {
      handleError(requestError, "No se pudo publicar el flujo.");
    } finally {
      setBusyAction("");
    }
  };

  const duplicate = async () => {
    if (!editor?.id) return;
    setBusyAction("duplicate");
    setError("");
    try {
      const response = await api.duplicateChatbotFlow(editor.id, editor.revision);
      await loadFlows();
      applyServerFlow(response.flow);
      setVersions([]);
      setNotice("Se creó una copia independiente en estado borrador.");
    } catch (requestError) {
      handleError(requestError, "No se pudo duplicar el flujo.");
    } finally {
      setBusyAction("");
    }
  };

  const remove = async () => {
    if (!editor?.id || !window.confirm(`¿Eliminar lógicamente “${draft?.name || "este flujo"}”? El historial se conservará.`)) return;
    setBusyAction("delete");
    setError("");
    try {
      await api.deleteChatbotFlow(editor.id, editor.revision);
      const rows = await loadFlows();
      setEditor(null);
      setVersions([]);
      setValidation(null);
      setDirty(false);
      if (rows[0]?.id) await openFlow(rows[0].id);
      setNotice("Flujo eliminado lógicamente.");
    } catch (requestError) {
      handleError(requestError, "No se pudo eliminar el flujo.");
    } finally {
      setBusyAction("");
    }
  };

  const restore = async (version) => {
    if (!editor?.id || !window.confirm(`¿Restaurar la versión ${version} como nuevo borrador?`)) return;
    setBusyAction(`restore-${version}`);
    setError("");
    try {
      const response = await api.restoreChatbotFlowVersion(editor.id, editor.revision, version);
      await refreshAfterMutation(response.flow);
      setNotice(`Versión ${version} restaurada como borrador. Debe publicarse nuevamente para crear otro snapshot.`);
    } catch (requestError) {
      handleError(requestError, "No se pudo restaurar la versión.");
    } finally {
      setBusyAction("");
    }
  };

  const reloadServerVersion = () => {
    if (editor?.id) openFlow(editor.id);
  };

  const focusIssue = (issue) => {
    const indexed = String(issue?.path || "").match(/^questions\[(\d+)\]/);
    const identified = String(issue?.path || "").match(/^questions\.([a-zA-Z0-9_-]+)/);
    const question = indexed ? draft?.questions?.[Number(indexed[1])] : draft?.questions?.find((item) => item.id === identified?.[1]);
    if (question) document.getElementById(`chatbot-question-${question.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const issueCountByQuestion = new Map();
  (draft?.questions || []).forEach((question, index) => {
    issueCountByQuestion.set(question.id, issuesForQuestion(validationErrors, question, index));
  });

  return (
    <div className="space-y-5" data-testid="chatbot-management">
      <section className="overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/10 via-base-100 to-secondary/10 p-5 shadow-sm md:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Chatbot comercial · Etapas 2–4</p>
            <h2 className="mt-2 text-2xl font-bold md:text-3xl">Editor de flujos y simulación</h2>
            <p className="mt-2 max-w-3xl text-sm opacity-70">Editor, simulación y preparación controlada del piloto. El motor, las validaciones, la transferencia y los controles efectivos se ejecutan en el backend.</p>
          </div>
          <div className="flex flex-wrap gap-2"><button type="button" className="btn btn-outline btn-sm" onClick={loadCatalogChoices} disabled={Boolean(busyAction)}><BookOpen className="h-4 w-4" /> Cargar catálogo para ventas</button><button type="button" className="btn btn-outline btn-sm" onClick={createFromPintureriaTemplate}><BookOpen className="h-4 w-4" /> Plantilla pinturería</button>
          <button type="button" className="btn btn-primary btn-sm" onClick={createNew}><Plus className="h-4 w-4" /> Nuevo flujo</button></div>
        </div>
        <div className="alert alert-warning mt-5 text-sm">
          <ShieldCheck className="h-5 w-5" />
          <span><b>Piloto bloqueado por defecto:</b> publicar crea un snapshot administrativo; la ejecución exige todos los controles backend y una conexión Meta verificada.</span>
        </div>
      </section>

      {catalogChoices.length ? <section className="rounded-2xl border border-primary/30 bg-base-100 p-4" aria-label="Crear flujo con catálogo">
        <h3 className="font-semibold">Plantilla con productos y precios del catálogo</h3>
        <p className="mt-1 text-sm opacity-70">Elegí un número con catálogo asignado. La plantilla admite hasta 3 productos por solicitud; calcula un subtotal estimativo sin validar stock ni envío.</p>
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <label className="form-control flex-1"><span className="label-text">Número / catálogo</span>
            <select className="select select-bordered" value={selectedCatalogPhone} onChange={(event) => setSelectedCatalogPhone(event.target.value)}>
              {catalogChoices.map(({ phoneId, catalog }) => <option key={phoneId} value={phoneId}>{phoneId} · {catalog.name}</option>)}
            </select>
          </label>
          <button type="button" className="btn btn-primary" onClick={createFromCatalogTemplate}>Crear borrador de ventas</button>
        </div>
      </section> : null}

      <ChatbotRuntimeConfigPanel api={api} />

      {error ? <div className="alert alert-error"><AlertTriangle className="h-5 w-5" /><span>{error}</span></div> : null}
      {notice ? <div className="alert alert-success"><CheckCircle2 className="h-5 w-5" /><span>{notice}</span></div> : null}
      {conflict ? (
        <div className="alert alert-warning">
          <AlertTriangle className="h-5 w-5" />
          <div className="flex flex-1 flex-wrap items-center justify-between gap-3">
            <span>Conflicto de concurrencia{conflict.currentRevision ? `: el servidor está en revisión ${conflict.currentRevision}` : ""}. Tus cambios locales siguen visibles.</span>
            <button type="button" className="btn btn-warning btn-sm" onClick={reloadServerVersion}>Descartar cambios y recargar</button>
          </div>
        </div>
      ) : null}

      <div className="grid items-start gap-5 xl:grid-cols-[19rem_minmax(0,1fr)]">
        <aside className="rounded-2xl border border-base-300 bg-base-100 shadow-sm xl:sticky xl:top-4">
          <div className="flex items-center justify-between border-b border-base-300 p-4">
            <div><h3 className="font-semibold">Flujos</h3><p className="text-xs opacity-60">{flows.length} configurados</p></div>
            <button type="button" className="btn btn-square btn-ghost btn-sm" onClick={loadFlows} disabled={loadingList} title="Actualizar lista"><RefreshCw className={`h-4 w-4 ${loadingList ? "animate-spin" : ""}`} /></button>
          </div>
          <div className="max-h-[32rem] space-y-2 overflow-y-auto p-3">
            {flows.map((flow) => (
              <button
                type="button"
                key={flow.id}
                className={`w-full rounded-xl border p-3 text-left transition ${selectedId === flow.id && !isNew ? "border-primary bg-primary/10" : "border-base-300 hover:border-primary/50 hover:bg-base-200"}`}
                onClick={() => { if (!dirty || window.confirm("Hay cambios sin guardar. ¿Abrir otro flujo y descartarlos?")) openFlow(flow.id); }}
              >
                <div className="flex items-start justify-between gap-2"><span className="font-medium">{flow.name || "Sin nombre"}</span><span className={`badge badge-sm ${statusTone(flow.status)}`}>{flow.status}</span></div>
                <p className="mt-1 truncate text-xs opacity-60">{flow.businessPhoneId || "Sin número asignado"}</p>
                <p className="mt-2 text-[11px] opacity-60">Rev. {flow.revision} · {flow.publishedVersion ? `v${flow.publishedVersion}` : "sin publicar"}</p>
              </button>
            ))}
            {!loadingList && !flows.length ? <div className="p-5 text-center text-sm opacity-60">Todavía no hay flujos. Creá el primero.</div> : null}
            {loadingList ? <div className="flex justify-center p-5"><span className="loading loading-spinner loading-sm" /></div> : null}
          </div>
        </aside>

        <main className="min-w-0 space-y-5">
          {loadingFlow ? <div className="flex h-64 items-center justify-center"><span className="loading loading-spinner loading-lg" /></div> : null}
          {!loadingFlow && !editor ? (
            <div className="rounded-2xl border border-dashed border-base-300 bg-base-100 p-10 text-center"><Bot className="mx-auto h-12 w-12 opacity-25" /><h3 className="mt-3 font-semibold">Seleccioná o creá un flujo</h3></div>
          ) : null}
          {!loadingFlow && editor && draft ? (
            <>
              <nav className="tabs tabs-boxed w-full bg-base-100 p-1 shadow-sm" aria-label="Opciones del asistente">
                <button type="button" role="tab" aria-selected={activeAssistantView === "configure"} className={`tab gap-2 ${activeAssistantView === "configure" ? "tab-active" : ""}`} onClick={() => setActiveAssistantView("configure")}><Bot className="h-4 w-4" /> Configurar</button>
                <button type="button" role="tab" aria-selected={activeAssistantView === "simulate"} className={`tab gap-2 ${activeAssistantView === "simulate" ? "tab-active" : ""}`} onClick={() => setActiveAssistantView("simulate")} disabled={isNew} title={isNew ? "Guardá el asistente antes de probarlo" : "Abrir simulación aislada"}><PlayCircle className="h-4 w-4" /> Probar asistente</button>
                <button type="button" role="tab" aria-selected={activeAssistantView === "versions"} className={`tab gap-2 ${activeAssistantView === "versions" ? "tab-active" : ""}`} onClick={() => setActiveAssistantView("versions")} disabled={isNew}><FileClock className="h-4 w-4" /> Versiones</button>
              </nav>

              {activeAssistantView === "configure" ? <>
              <section className="rounded-2xl border border-base-300 bg-base-100 p-4 shadow-sm md:p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`badge ${statusTone(editor.status)}`}>{isNew ? "nuevo" : editor.status}</span>
                      <span className="badge badge-outline">{isNew ? "sin guardar" : `revisión ${editor.revision}`}</span>
                      {dirty ? <span className="badge badge-warning">cambios sin guardar</span> : null}
                      <span className="badge badge-error badge-outline">runtime deshabilitado</span>
                    </div>
                    <h3 className="mt-3 text-xl font-bold">{draft.name || "Nuevo flujo"}</h3>
                    <p className="mt-1 text-xs opacity-60">{editor.id || "Se asignará un identificador al guardar"}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className="btn btn-outline btn-sm" onClick={validateDraft} disabled={Boolean(busyAction)}><CheckCircle2 className="h-4 w-4" /> Validar</button>
                    <button type="button" className="btn btn-primary btn-sm" onClick={save} disabled={Boolean(busyAction)}>{busyAction === "save" ? <span className="loading loading-spinner loading-xs" /> : <Save className="h-4 w-4" />} {isNew ? "Crear borrador" : "Guardar"}</button>
                    {!isNew ? <button type="button" className="btn btn-success btn-sm" onClick={publish} disabled={Boolean(busyAction) || dirty} title={dirty ? "Guardá los cambios antes de publicar" : "Publicar snapshot"}><Send className="h-4 w-4" /> Publicar</button> : null}
                  </div>
                </div>

                <div className="mt-5 grid gap-3 md:grid-cols-2">
                  <label className="form-control">
                    <span className="label-text mb-1 text-xs font-medium">Nombre</span>
                    <input className="input input-bordered" maxLength={160} value={draft.name || ""} onChange={(event) => updateDraft({ ...draft, name: event.target.value })} placeholder="Nombre interno del flujo" />
                  </label>
                  <label className="form-control">
                    <span className="label-text mb-1 text-xs font-medium">ID del número empresarial</span>
                    <input className="input input-bordered" maxLength={25} value={editor.businessPhoneId || ""} onChange={(event) => updateMetadata({ businessPhoneId: event.target.value.replace(/\D/g, "") })} placeholder="Opcional en Etapa 2" />
                  </label>
                  <label className="form-control md:col-span-2">
                    <span className="label-text mb-1 text-xs font-medium">Descripción administrativa</span>
                    <textarea className="textarea textarea-bordered" maxLength={1000} value={draft.description || ""} onChange={(event) => updateDraft({ ...draft, description: event.target.value })} placeholder="Objetivo y alcance del flujo" />
                  </label>
                  <label className="form-control md:col-span-2">
                    <span className="label-text mb-1 text-xs font-medium">Bienvenida</span>
                    <textarea className="textarea textarea-bordered" maxLength={1000} value={draft.welcomeMessage || ""} onChange={(event) => updateDraft({ ...draft, welcomeMessage: event.target.value })} placeholder="Mensaje inicial configurable" />
                  </label>
                  <label className="form-control md:col-span-2">
                    <span className="label-text mb-1 text-xs font-medium">Cierre</span>
                    <textarea className="textarea textarea-bordered" maxLength={1000} value={draft.closingMessage || ""} onChange={(event) => updateDraft({ ...draft, closingMessage: event.target.value })} placeholder="Mensaje previo a la transferencia" />
                  </label>
                  <label className="form-control md:col-span-2">
                    <span className="label-text mb-1 text-xs font-medium">Respuesta inválida general</span>
                    <input className="input input-bordered" maxLength={500} value={draft.invalidMessage || ""} onChange={(event) => updateDraft({ ...draft, invalidMessage: event.target.value })} />
                  </label>
                  <label className="form-control">
                    <span className="label-text mb-1 text-xs font-medium">Máximo de intentos</span>
                    <select className="select select-bordered" value={draft.maxAttempts || 3} onChange={(event) => updateDraft({ ...draft, maxAttempts: Number(event.target.value) })}>{Array.from({ length: 10 }, (_, index) => index + 1).map((value) => <option key={value} value={value}>{value}</option>)}</select>
                  </label>
                  <label className="form-control">
                    <span className="label-text mb-1 text-xs font-medium">Paso inicial</span>
                    <select className="select select-bordered" value={draft.startQuestionId || ""} onChange={(event) => updateDraft({ ...draft, startQuestionId: event.target.value })}>{draft.questions.map((question, index) => <option key={question.id} value={question.id}>{index + 1}. {question.prompt || question.key || question.id}</option>)}</select>
                  </label>
                </div>

                <div className="mt-5 rounded-xl border border-primary/30 bg-primary/5 p-4">
                  <h4 className="font-semibold">Confirmación del pedido</h4>
                  <p className="mt-1 text-sm opacity-70">El bot prioriza recopilar los datos antes de ofrecer ayuda humana. El cliente siempre puede escribir «asesor» para pedir atención. Confirmar no implica pago ni entrega.</p>
                  <label className="mt-3 flex cursor-pointer items-center gap-3">
                    <input type="checkbox" className="checkbox checkbox-primary" checked={draft.confirmation?.enabled === true} onChange={(event) => updateDraft({ ...draft, confirmation: { ...draft.confirmation, enabled: event.target.checked } })} />
                    <span className="text-sm font-medium">Pedir confirmación explícita antes de transferir</span>
                  </label>
                  {draft.confirmation?.enabled ? (
                    <div className="mt-3 grid gap-3 md:grid-cols-2">
                      <label className="form-control md:col-span-2"><span className="label-text mb-1 text-xs">Mensaje de revisión</span><textarea className="textarea textarea-bordered" maxLength={450} value={draft.confirmation.prompt || ""} onChange={(event) => updateDraft({ ...draft, confirmation: { ...draft.confirmation, prompt: event.target.value } })} /></label>
                      <label className="form-control"><span className="label-text mb-1 text-xs">Botón para confirmar</span><input className="input input-bordered" maxLength={20} value={draft.confirmation.confirmLabel || ""} onChange={(event) => updateDraft({ ...draft, confirmation: { ...draft.confirmation, confirmLabel: event.target.value } })} /></label>
                      <label className="form-control"><span className="label-text mb-1 text-xs">Botón para modificar</span><input className="input input-bordered" maxLength={20} value={draft.confirmation.editLabel || ""} onChange={(event) => updateDraft({ ...draft, confirmation: { ...draft.confirmation, editLabel: event.target.value } })} /></label>
                    </div>
                  ) : null}
                  <p className="mt-2 text-xs opacity-60">Al modificar, el formulario vuelve al inicio. La confirmación se registra en la conversación como oportunidad comercial, no como venta cobrada.</p>
                </div>

                <div className="mt-5 rounded-xl bg-base-200 p-4">
                  <h4 className="font-semibold">Transferencia a vendedor</h4>
                  <div className="mt-3 grid gap-3 md:grid-cols-2">
                    <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-base-300 bg-base-100 p-3">
                      <input type="checkbox" className="checkbox checkbox-primary" checked={draft.transfer?.onComplete !== false} onChange={(event) => updateDraft({ ...draft, transfer: { ...draft.transfer, onComplete: event.target.checked } })} />
                      <span className="text-sm font-medium">Transferir al completar</span>
                    </label>
                    <label className="form-control">
                      <span className="label-text mb-1 text-xs font-medium">Palabras para pedir atención humana</span>
                      <input className="input input-bordered" value={(draft.transfer?.humanKeywords || []).join(", ")} onChange={(event) => updateDraft({ ...draft, transfer: { ...draft.transfer, humanKeywords: event.target.value.split(",").map((value) => value.trim()).filter(Boolean) } })} placeholder="vendedor, asesor, persona" />
                    </label>
                    <label className="form-control md:col-span-2">
                      <span className="label-text mb-1 text-xs font-medium">Mensaje de transferencia</span>
                      <input className="input input-bordered" maxLength={500} value={draft.transfer?.message || ""} onChange={(event) => updateDraft({ ...draft, transfer: { ...draft.transfer, message: event.target.value } })} />
                    </label>
                  </div>
                </div>

                {!isNew ? (
                  <div className="mt-5 flex flex-wrap gap-2 border-t border-base-300 pt-4">
                    <button type="button" className="btn btn-outline btn-sm" onClick={duplicate} disabled={Boolean(busyAction) || dirty}><Copy className="h-4 w-4" /> Duplicar</button>
                    <button type="button" className="btn btn-error btn-outline btn-sm" onClick={remove} disabled={Boolean(busyAction)}><Trash2 className="h-4 w-4" /> Eliminar</button>
                  </div>
                ) : null}
              </section>

              <ValidationPanel validation={validation} onFocusIssue={focusIssue} />

              <section className="space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div><h3 className="text-lg font-bold">Preguntas y pasos</h3><p className="text-xs opacity-60">El orden visual no cambia las rutas configuradas. Definí destinos explícitos.</p></div>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => updateDraft(appendQuestion(draft))} disabled={draft.questions.length >= 100}><Plus className="h-4 w-4" /> Agregar pregunta</button>
                </div>
                {draft.questions.map((question, index) => (
                  <ChatbotQuestionEditor
                    key={question.id}
                    question={question}
                    index={index}
                    total={draft.questions.length}
                    questions={draft.questions}
                    issues={issueCountByQuestion.get(question.id) || []}
                    onChange={(nextQuestion) => updateDraft({ ...draft, questions: draft.questions.map((item, current) => current === index ? nextQuestion : item) })}
                    onMove={(direction) => updateDraft(moveQuestion(draft, index, direction))}
                    onDuplicate={() => updateDraft(duplicateQuestion(draft, index))}
                    onDelete={() => updateDraft(removeQuestion(draft, index))}
                  />
                ))}
              </section>

              <FlowMap flow={draft} />
              </> : null}

              {activeAssistantView === "simulate" && !isNew ? <ChatbotSimulator key={editor.id} assistant={editor} draft={draft} api={api} /> : null}

              {activeAssistantView === "versions" && !isNew ? (
                <section className="rounded-2xl border border-base-300 bg-base-100 p-4 shadow-sm md:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div><h3 className="flex items-center gap-2 font-semibold"><FileClock className="h-5 w-5 text-primary" /> Historial de versiones</h3><p className="mt-1 text-xs opacity-60">Los snapshots publicados son inmutables. Restaurar crea un borrador nuevo.</p></div>
                    <span className="badge badge-outline">{versions.length} versiones</span>
                  </div>
                  <div className="mt-4 space-y-2">
                    {versions.map((version) => (
                      <div key={version.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-base-200 p-3">
                        <div>
                          <div className="flex items-center gap-2"><span className="badge badge-primary">v{version.version}</span>{editor.publishedVersion === version.version ? <span className="badge badge-success badge-sm">publicada actual</span> : null}<span className="badge badge-error badge-outline badge-sm">runtime false</span></div>
                          <p className="mt-2 text-sm font-medium">{version.flow?.name || editor.name}</p>
                          <p className="text-xs opacity-60">{formatChatbotDate(version.publishedAt)} · {version.publishedByEmail || "Administrador"}</p>
                        </div>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => restore(version.version)} disabled={Boolean(busyAction) || dirty}>{busyAction === `restore-${version.version}` ? <span className="loading loading-spinner loading-xs" /> : <Clock3 className="h-4 w-4" />} Restaurar borrador</button>
                      </div>
                    ))}
                    {!versions.length ? <p className="rounded-xl border border-dashed border-base-300 p-5 text-center text-sm opacity-60">Todavía no hay versiones publicadas.</p> : null}
                  </div>
                </section>
              ) : null}
            </>
          ) : null}
        </main>
      </div>
    </div>
  );
}
