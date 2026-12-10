import {
  ArrowDown,
  ArrowUp,
  Copy,
  GitBranch,
  Plus,
  Trash2,
} from "lucide-react";
import {
  CHATBOT_BRANCH_OPERATORS,
  CHATBOT_QUESTION_TYPES,
  createChatbotBranch,
  createChatbotOption,
} from "../../lib/chatbotEditor.js";

function TargetSelect({ value, questions, currentId, onChange, label = "Siguiente paso" }) {
  return (
    <label className="form-control w-full">
      <span className="label-text mb-1 text-xs font-medium">{label}</span>
      <select
        className="select select-bordered select-sm w-full"
        value={value || ""}
        onChange={(event) => onChange(event.target.value || null)}
      >
        <option value="">Finalizar recorrido</option>
        {questions.filter((item) => item.id !== currentId).map((item, index) => (
          <option key={item.id} value={item.id}>
            {index + 1}. {item.prompt || item.key || item.id}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function ChatbotQuestionEditor({
  question,
  index,
  total,
  questions,
  issues = [],
  onChange,
  onMove,
  onDuplicate,
  onDelete,
}) {
  const patch = (values) => onChange({ ...question, ...values });
  const patchValidation = (key, value) => patch({
    validation: { ...(question.validation || {}), [key]: value },
  });
  const updateOption = (optionIndex, values) => patch({
    options: (question.options || []).map((option, current) =>
      current === optionIndex ? { ...option, ...values } : option
    ),
  });
  const updateBranch = (branchIndex, values) => patch({
    branches: (question.branches || []).map((branch, current) =>
      current === branchIndex ? { ...branch, ...values } : branch
    ),
  });
  const usesOptions = question.type === "buttons" || question.type === "list";

  return (
    <article
      id={`chatbot-question-${question.id}`}
      className={`rounded-2xl border bg-base-100 p-4 shadow-sm md:p-5 ${issues.length ? "border-error/60" : "border-base-300"}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="badge badge-primary badge-sm">Paso {index + 1}</span>
            <span className="text-xs opacity-60">{question.id}</span>
          </div>
          <h3 className="mt-2 font-semibold">{question.prompt || "Pregunta sin completar"}</h3>
        </div>
        <div className="flex flex-wrap gap-1">
          <button type="button" className="btn btn-square btn-ghost btn-sm" onClick={() => onMove(-1)} disabled={index === 0} title="Subir paso">
            <ArrowUp className="h-4 w-4" />
          </button>
          <button type="button" className="btn btn-square btn-ghost btn-sm" onClick={() => onMove(1)} disabled={index === total - 1} title="Bajar paso">
            <ArrowDown className="h-4 w-4" />
          </button>
          <button type="button" className="btn btn-square btn-ghost btn-sm" onClick={onDuplicate} title="Duplicar paso">
            <Copy className="h-4 w-4" />
          </button>
          <button type="button" className="btn btn-square btn-ghost btn-sm text-error" onClick={onDelete} disabled={total === 1} title="Eliminar paso">
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <label className="form-control md:col-span-2">
          <span className="label-text mb-1 text-xs font-medium">Pregunta</span>
          <textarea
            className="textarea textarea-bordered min-h-20"
            value={question.prompt || ""}
            maxLength={1000}
            onChange={(event) => patch({ prompt: event.target.value })}
            placeholder="Escribí la pregunta que verá el contacto"
          />
        </label>
        <label className="form-control">
          <span className="label-text mb-1 text-xs font-medium">Clave de respuesta</span>
          <input
            className="input input-bordered input-sm"
            value={question.key || ""}
            maxLength={80}
            onChange={(event) => patch({ key: event.target.value })}
            placeholder="localidad_cliente"
          />
        </label>
        <label className="form-control">
          <span className="label-text mb-1 text-xs font-medium">Tipo</span>
          <select
            className="select select-bordered select-sm"
            value={question.type || "text"}
            onChange={(event) => patch({ type: event.target.value })}
          >
            {CHATBOT_QUESTION_TYPES.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
          </select>
        </label>
        <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-base-300 p-3">
          <input
            type="checkbox"
            className="checkbox checkbox-primary checkbox-sm"
            checked={question.required !== false}
            onChange={(event) => patch({ required: event.target.checked })}
          />
          <span className="text-sm font-medium">Respuesta obligatoria</span>
        </label>
        <TargetSelect
          value={question.nextQuestionId}
          questions={questions}
          currentId={question.id}
          onChange={(nextQuestionId) => patch({ nextQuestionId })}
        />
        <label className="form-control md:col-span-2">
          <span className="label-text mb-1 text-xs font-medium">Mensaje ante respuesta inválida (opcional)</span>
          <input
            className="input input-bordered input-sm"
            value={question.invalidMessage || ""}
            maxLength={500}
            onChange={(event) => patch({ invalidMessage: event.target.value || null })}
            placeholder="Usa el mensaje general si queda vacío"
          />
        </label>
      </div>

      {question.type === "text" ? (
        <section className="mt-4 rounded-xl bg-base-200 p-3">
          <h4 className="text-sm font-semibold">Validación de texto</h4>
          <div className="mt-3 grid gap-3 md:grid-cols-3">
            <label className="form-control">
              <span className="label-text mb-1 text-xs">Mínimo de caracteres</span>
              <input type="number" min="0" className="input input-bordered input-sm" value={question.validation?.minLength ?? ""} onChange={(event) => patchValidation("minLength", event.target.value)} />
            </label>
            <label className="form-control">
              <span className="label-text mb-1 text-xs">Máximo de caracteres</span>
              <input type="number" min="0" className="input input-bordered input-sm" value={question.validation?.maxLength ?? ""} onChange={(event) => patchValidation("maxLength", event.target.value)} />
            </label>
            <label className="form-control md:col-span-3">
              <span className="label-text mb-1 text-xs">Patrón seguro, anclado con ^ y $ (opcional)</span>
              <input className="input input-bordered input-sm font-mono" value={question.validation?.pattern || ""} maxLength={160} onChange={(event) => patchValidation("pattern", event.target.value)} placeholder="^[A-Za-z ]+$" />
            </label>
          </div>
        </section>
      ) : null}

      {question.type === "number" ? (
        <section className="mt-4 rounded-xl bg-base-200 p-3">
          <h4 className="text-sm font-semibold">Validación numérica</h4>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="form-control">
              <span className="label-text mb-1 text-xs">Mínimo</span>
              <input type="number" className="input input-bordered input-sm" value={question.validation?.min ?? ""} onChange={(event) => patchValidation("min", event.target.value)} />
            </label>
            <label className="form-control">
              <span className="label-text mb-1 text-xs">Máximo</span>
              <input type="number" className="input input-bordered input-sm" value={question.validation?.max ?? ""} onChange={(event) => patchValidation("max", event.target.value)} />
            </label>
          </div>
        </section>
      ) : null}

      {usesOptions ? (
        <section className="mt-4 rounded-xl border border-base-300 p-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-semibold">Opciones</h4>
              <p className="text-xs opacity-60">El motor admite hasta 10 opciones.</p>
            </div>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={(question.options || []).length >= 10}
              onClick={() => patch({ options: [...(question.options || []), createChatbotOption()] })}
            >
              <Plus className="h-4 w-4" /> Agregar
            </button>
          </div>
          <div className="mt-3 space-y-3">
            {(question.options || []).map((option, optionIndex) => (
              <div key={option.id} className="grid gap-2 rounded-xl bg-base-200 p-3 md:grid-cols-[1fr_1fr_1.2fr_auto]">
                <input className="input input-bordered input-sm" value={option.label || ""} maxLength={question.type === "buttons" ? 20 : 24} onChange={(event) => updateOption(optionIndex, { label: event.target.value })} placeholder={question.type === "buttons" ? "Etiqueta visible (máx. 20)" : "Etiqueta visible (máx. 24)"} />
                <input className="input input-bordered input-sm" value={option.value || ""} maxLength={120} onChange={(event) => updateOption(optionIndex, { value: event.target.value })} placeholder="Valor guardado" />
                <TargetSelect value={option.nextQuestionId} questions={questions} currentId={question.id} label="Destino opcional" onChange={(nextQuestionId) => updateOption(optionIndex, { nextQuestionId })} />
                <button type="button" className="btn btn-square btn-ghost btn-sm text-error self-end" onClick={() => patch({ options: question.options.filter((_, current) => current !== optionIndex) })} title="Eliminar opción"><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
            {!(question.options || []).length ? <p className="text-sm text-warning">Este tipo requiere al menos una opción.</p> : null}
          </div>
        </section>
      ) : null}

      <section className="mt-4 rounded-xl border border-base-300 p-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="flex items-center gap-2 text-sm font-semibold"><GitBranch className="h-4 w-4" /> Bifurcaciones</h4>
            <p className="text-xs opacity-60">La primera condición que coincida define el siguiente paso.</p>
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => patch({ branches: [...(question.branches || []), createChatbotBranch()] })}>
            <Plus className="h-4 w-4" /> Condición
          </button>
        </div>
        <div className="mt-3 space-y-3">
          {(question.branches || []).map((branch, branchIndex) => (
            <div key={`${question.id}-branch-${branchIndex}`} className="grid gap-2 rounded-xl bg-base-200 p-3 md:grid-cols-[1fr_1fr_1.2fr_auto]">
              <select className="select select-bordered select-sm" value={branch.operator || "equals"} onChange={(event) => updateBranch(branchIndex, { operator: event.target.value })}>
                {CHATBOT_BRANCH_OPERATORS.map((operator) => <option key={operator.value} value={operator.value}>{operator.label}</option>)}
              </select>
              {branch.operator === "exists" ? <div className="self-center text-xs opacity-60">No requiere valor</div> : branch.operator === "in" ? (
                <input className="input input-bordered input-sm" value={(branch.values || []).join(", ")} onChange={(event) => updateBranch(branchIndex, { values: event.target.value.split(",").map((value) => value.trim()).filter(Boolean) })} placeholder="valor 1, valor 2" />
              ) : (
                <input className="input input-bordered input-sm" value={branch.value || ""} onChange={(event) => updateBranch(branchIndex, { value: event.target.value })} placeholder="Valor a comparar" />
              )}
              <TargetSelect value={branch.nextQuestionId} questions={questions} currentId={question.id} label="Destino" onChange={(nextQuestionId) => updateBranch(branchIndex, { nextQuestionId })} />
              <button type="button" className="btn btn-square btn-ghost btn-sm text-error self-end" onClick={() => patch({ branches: question.branches.filter((_, current) => current !== branchIndex) })} title="Eliminar bifurcación"><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
          {!(question.branches || []).length ? <p className="text-xs opacity-60">Sin condiciones: se usará el destino general o el de la opción elegida.</p> : null}
        </div>
      </section>

      {issues.length ? (
        <div className="mt-4 rounded-xl border border-error/30 bg-error/10 p-3 text-sm text-error">
          <ul className="list-disc space-y-1 pl-5">
            {issues.map((item, issueIndex) => <li key={`${item.path}-${issueIndex}`}>{item.message}</li>)}
          </ul>
        </div>
      ) : null}
    </article>
  );
}
