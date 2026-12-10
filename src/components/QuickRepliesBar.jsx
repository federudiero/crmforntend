// src/components/QuickRepliesBar.jsx
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { db } from "../firebase";
import {
  collection,
  getDocs,
  orderBy,
  query,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
} from "firebase/firestore";
import { useAuthState } from "../hooks/useAuthState.js";
import {
  Plus,
  Save,
  X,
  Pencil,
  Trash2,
  Search,
  MessageSquarePlus,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

export default function QuickRepliesBar({ onPick, compact = false }) {
  const { user } = useAuthState();

  const [globalRows, setGlobalRows] = useState([]);
  const [userRows, setUserRows] = useState([]);
  const [openUserModal, setOpenUserModal] = useState(false);

  const scrollRef = useRef(null);
  const [scrollState, setScrollState] = useState({
    canLeft: false,
    canRight: false,
  });

  const PRESETS = useMemo(
    () => [
      "¡Gracias por tu compra! 🧾",
      "¿Coordinamos envío? 🚚",
      "¿Te quedó alguna duda? 👇",
      "¿Te interesa ver más opciones?",
      "¡Listo! Cualquier cosa estoy acá ✨",
    ],
    []
  );

  useEffect(() => {
    (async () => {
      try {
        const q = query(collection(db, "quickReplies"), orderBy("ord", "asc"));
        const snap = await getDocs(q);
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setGlobalRows(list);
      } catch {
        setGlobalRows([]);
      }
    })();
  }, []);

  useEffect(() => {
    if (!user?.uid) return;

    const base = collection(db, "users", user.uid, "quickReplies");
    const q = query(base, orderBy("updatedAt", "desc"));

    const unsub = onSnapshot(
      q,
      (snap) => {
        const arr = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setUserRows(arr);
      },
      () => setUserRows([])
    );

    return () => unsub();
  }, [user?.uid]);

  const items = useMemo(() => {
    const cloudGlobal = globalRows.map((r) => r.text).filter(Boolean);
    const cloudUser = userRows.map((r) => r.text).filter(Boolean);
    return [...cloudUser, ...PRESETS, ...cloudGlobal];
  }, [globalRows, userRows, PRESETS]);

  const refreshScrollState = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;

    const canLeft = el.scrollLeft > 4;
    const canRight = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;

    setScrollState((prev) => {
      if (prev.canLeft === canLeft && prev.canRight === canRight) return prev;
      return { canLeft, canRight };
    });
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const update = () => refreshScrollState();

    update();

    const raf = requestAnimationFrame(update);

    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);

    let resizeObserver = null;

    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(update);
      resizeObserver.observe(el);
    }

    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      resizeObserver?.disconnect();
    };
  }, [items.length, refreshScrollState]);

  const scrollQuickReplies = useCallback(
    (direction) => {
      const el = scrollRef.current;
      if (!el) return;

      const distance = Math.max(240, Math.round(el.clientWidth * 0.75));

      el.scrollBy({
        left: direction * distance,
        behavior: "smooth",
      });

      window.setTimeout(refreshScrollState, 220);
    },
    [refreshScrollState]
  );

  const handleWheelScroll = (event) => {
    const el = event.currentTarget;

    if (el.scrollWidth <= el.clientWidth) return;
    if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;

    event.preventDefault();
    el.scrollLeft += event.deltaY;
  };

  if (!items.length) return null;

  return (
    <>
      <style>
        {`
          .quick-replies-scrollbar {
            scrollbar-width: thin;
            scrollbar-color: rgba(148, 163, 184, 0.75) transparent;
          }

          .quick-replies-scrollbar::-webkit-scrollbar {
            height: 8px;
          }

          .quick-replies-scrollbar::-webkit-scrollbar-track {
            background: transparent;
          }

          .quick-replies-scrollbar::-webkit-scrollbar-thumb {
            background: rgba(148, 163, 184, 0.75);
            border-radius: 999px;
          }

          .quick-replies-scrollbar:hover::-webkit-scrollbar-thumb {
            background: rgba(100, 116, 139, 0.9);
          }
        `}
      </style>

      <div
        className={[
          "flex w-full min-w-0 items-center gap-1",
          compact ? "mt-2" : "mt-3",
        ].join(" ")}
      >
        <button
          type="button"
          className="hidden btn btn-xs btn-circle sm:inline-flex shrink-0"
          onClick={() => scrollQuickReplies(-1)}
          disabled={!scrollState.canLeft}
          title="Ver respuestas anteriores"
          aria-label="Ver respuestas anteriores"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div
          ref={scrollRef}
          className={[
            "quick-replies-scrollbar",
            "flex min-w-0 flex-1 items-center gap-2",
            "overflow-x-auto overflow-y-hidden whitespace-nowrap",
            "overscroll-x-contain scroll-smooth pb-2",
          ].join(" ")}
          onWheel={handleWheelScroll}
        >
          {items.map((t, i) => {
            const label = t.length > 28 ? `${t.slice(0, 28)}…` : t;

            return (
              <button
                key={`${t}-${i}`}
                type="button"
                className={[
                  "btn btn-xs rounded-full shrink-0",
                  "max-w-[240px] truncate",
                  "border border-base-300",
                  "bg-base-100 text-base-content",
                  "hover:bg-base-200",
                  "transition-colors",
                ].join(" ")}
                onClick={() => onPick?.(t)}
                title={t}
              >
                {label}
              </button>
            );
          })}

          <button
            type="button"
            className={[
              "btn btn-xs rounded-full shrink-0",
              "border border-base-300",
              "bg-base-100 text-base-content",
              "hover:bg-base-200",
              "transition-colors",
            ].join(" ")}
            onClick={() => setOpenUserModal(true)}
            title="Administrar tus respuestas"
          >
            <MessageSquarePlus className="w-4 h-4 sm:mr-1" />
            <span className="hidden sm:inline">Mis respuestas</span>
          </button>
        </div>

        <button
          type="button"
          className="hidden btn btn-xs btn-circle sm:inline-flex shrink-0"
          onClick={() => scrollQuickReplies(1)}
          disabled={!scrollState.canRight}
          title="Ver más respuestas"
          aria-label="Ver más respuestas"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      <UserQuickRepliesModal
        open={openUserModal}
        onClose={() => setOpenUserModal(false)}
        onInsert={(txt) => onPick?.(txt)}
      />
    </>
  );
}

function UserQuickRepliesModal({ open, onClose, onInsert }) {
  const { user } = useAuthState();
  const uid = user?.uid || null;

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [queryStr, setQueryStr] = useState("");
  const [form, setForm] = useState({ id: null, title: "", text: "" });

  const inputTitleRef = useRef(null);

  useEffect(() => {
    if (!open || !uid) return;

    setLoading(true);

    const base = collection(db, "users", uid, "quickReplies");
    const q = query(base, orderBy("updatedAt", "desc"));

    const unsub = onSnapshot(
      q,
      (snap) => {
        const arr = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setItems(arr);
        setLoading(false);
      },
      () => {
        setItems([]);
        setLoading(false);
      }
    );

    return () => unsub();
  }, [open, uid]);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => inputTitleRef.current?.focus(), 120);
    return () => clearTimeout(t);
  }, [open, form.id]);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose?.();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  const filtered = useMemo(() => {
    const q = (queryStr || "").toLowerCase().trim();

    if (!q) return items;

    return items.filter(
      (it) =>
        (it.title || "").toLowerCase().includes(q) ||
        (it.text || "").toLowerCase().includes(q)
    );
  }, [items, queryStr]);

  const resetForm = () => setForm({ id: null, title: "", text: "" });

  const startCreate = () => {
    resetForm();
    requestAnimationFrame(() => inputTitleRef.current?.focus());
  };

  const startEdit = (it) => {
    setForm({
      id: it.id,
      title: it.title || "",
      text: it.text || "",
    });

    requestAnimationFrame(() => inputTitleRef.current?.focus());
  };

  const save = async () => {
    if (!uid) return;

    const title = (form.title || "").trim();
    const text = (form.text || "").trim();

    if (!title || !text) {
      alert("Completá título y contenido.");
      return;
    }

    try {
      setSaving(true);

      const base = collection(db, "users", uid, "quickReplies");

      if (!form.id) {
        await addDoc(base, {
          ownerUid: uid,
          title,
          text,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(doc(db, "users", uid, "quickReplies", form.id), {
          title,
          text,
          updatedAt: serverTimestamp(),
        });
      }

      resetForm();
    } catch (e) {
      alert(e?.message || "No se pudo guardar");
    } finally {
      setSaving(false);
    }
  };

  const removeItem = async (it) => {
    if (!uid || !it?.id) return;

    const ok = confirm(`¿Eliminar "${it.title}"?`);
    if (!ok) return;

    try {
      await deleteDoc(doc(db, "users", uid, "quickReplies", it.id));
      if (form.id === it.id) resetForm();
    } catch (e) {
      alert(e?.message || "No se pudo eliminar");
    }
  };

  if (!open) return null;

  const emptyState = loading
    ? "Cargando…"
    : queryStr
      ? "No hay respuestas que coincidan con la búsqueda."
      : "Todavía no tenés respuestas guardadas.";

  const renderActions = (it, compact = false) => (
    <div
      className={[
        "flex gap-2",
        compact ? "flex-wrap" : "justify-end",
      ].join(" ")}
    >
      <button
        type="button"
        className={compact ? "btn btn-primary btn-xs" : "btn btn-ghost btn-xs"}
        title="Insertar en chat"
        onClick={() => onInsert?.(it.text)}
      >
        ➤ Insertar
      </button>

      <button
        type="button"
        className={compact ? "btn btn-outline btn-xs" : "btn btn-ghost btn-xs"}
        title="Editar"
        onClick={() => startEdit(it)}
      >
        <Pencil className="w-3.5 h-3.5" />
        {compact && <span>Editar</span>}
      </button>

      <button
        type="button"
        className={
          compact
            ? "btn btn-ghost btn-xs text-error"
            : "btn btn-ghost btn-xs text-error"
        }
        title="Eliminar"
        onClick={() => removeItem(it)}
      >
        <Trash2 className="w-3.5 h-3.5" />
        {compact && <span>Eliminar</span>}
      </button>
    </div>
  );

  const modal = (
    <div
      className="fixed inset-0 z-[150] flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className={[
          "flex w-full min-h-0 flex-col overflow-hidden bg-base-100 text-base-content shadow-2xl",
          "h-[100dvh] rounded-none border-0",
          "sm:h-[90dvh] sm:max-w-5xl sm:rounded-2xl sm:border sm:border-base-300",
        ].join(" ")}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between px-3 py-3 border-b shrink-0 border-base-300 sm:px-4">
          <div className="min-w-0">
            <h3 className="text-base font-semibold truncate sm:text-lg">
              Mis respuestas rápidas
            </h3>
            <p className="mt-0.5 hidden text-xs opacity-60 sm:block">
              Creá, editá e insertá textos frecuentes sin salir del chat.
            </p>
          </div>

          <button
            type="button"
            className="btn btn-ghost btn-sm shrink-0"
            onClick={onClose}
          >
            <X className="w-4 h-4" />
            <span className="hidden sm:inline">Cerrar</span>
          </button>
        </header>

        <div className="flex flex-col flex-1 min-h-0 overflow-hidden lg:grid lg:grid-cols-5 lg:gap-4 lg:p-4">
          <section className="p-3 border-b shrink-0 border-base-300 bg-base-100 sm:p-4 lg:col-span-2 lg:h-full lg:min-h-0 lg:overflow-y-auto lg:rounded-xl lg:border lg:bg-base-200">
            <div className="flex items-center justify-between gap-3 mb-3">
              <h4 className="text-sm font-semibold sm:text-base">
                {form.id ? "Editar respuesta" : "Nueva respuesta"}
              </h4>

              <button
                type="button"
                className="btn btn-xs btn-outline shrink-0"
                onClick={startCreate}
              >
                <Plus className="w-3.5 h-3.5" />
                Nuevo
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3">
              <label className="w-full form-control">
                <span className="mb-1 text-xs font-medium opacity-70 sm:text-sm">
                  Título
                </span>
                <input
                  ref={inputTitleRef}
                  type="text"
                  className="w-full input input-sm input-bordered bg-base-100 text-base-content"
                  placeholder="Ej: ¡Gracias por tu compra!"
                  value={form.title}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, title: e.target.value }))
                  }
                />
              </label>

              <label className="w-full form-control">
                <span className="mb-1 text-xs font-medium opacity-70 sm:text-sm">
                  Contenido
                </span>
                <textarea
                  className="w-full textarea textarea-bordered min-h-[96px] max-h-[26dvh] bg-base-100 text-base-content lg:min-h-[180px] lg:max-h-[40vh]"
                  placeholder="Texto que se insertará en el chat"
                  value={form.text}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, text: e.target.value }))
                  }
                />
              </label>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={save}
                  disabled={saving}
                >
                  <Save className="w-4 h-4" />
                  {saving ? "Guardando…" : "Guardar"}
                </button>

                {!!form.id && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={resetForm}
                    disabled={saving}
                  >
                    Cancelar edición
                  </button>
                )}
              </div>
            </div>
          </section>

          <section className="flex flex-col flex-1 min-h-0 bg-base-100 lg:col-span-3 lg:h-full lg:rounded-xl lg:border lg:border-base-300">
            <div className="p-3 border-b shrink-0 border-base-300 sm:p-4 lg:border-b-0 lg:pb-3">
              <div className="relative">
                <Search className="absolute w-4 h-4 -translate-y-1/2 left-3 top-1/2 opacity-45" />
                <input
                  className="w-full pl-9 input input-sm input-bordered bg-base-100 text-base-content"
                  placeholder="Buscar por título o contenido…"
                  value={queryStr}
                  onChange={(e) => setQueryStr(e.target.value)}
                />
              </div>

              <div className="flex gap-2 pb-2 mt-3 overflow-x-auto overflow-y-hidden quick-replies-scrollbar overscroll-x-contain">
                {filtered.map((it) => {
                  const rawTitle = String(it.title || "").trim();
                  const label =
                    rawTitle.length > 22
                      ? `${rawTitle.slice(0, 22)}…`
                      : rawTitle;

                  return (
                    <button
                      key={it.id}
                      type="button"
                      className={[
                        "btn btn-xs rounded-full shrink-0",
                        "max-w-[180px] truncate",
                        "border border-base-300",
                        "bg-base-200 text-base-content",
                        "hover:bg-base-300",
                        "transition-colors",
                      ].join(" ")}
                      title={it.text}
                      onClick={() => onInsert?.(it.text)}
                    >
                      {label || "Sin título"}
                    </button>
                  );
                })}

                {!loading && filtered.length === 0 && (
                  <div className="text-sm shrink-0 opacity-60">
                    Sin resultados
                  </div>
                )}
              </div>
            </div>

            <div className="flex-1 min-h-0 px-3 py-3 overflow-y-auto sm:px-4 md:hidden">
              {loading || filtered.length === 0 ? (
                <div className="p-6 text-sm text-center border border-dashed opacity-75 rounded-xl border-base-300 bg-base-200">
                  {emptyState}
                </div>
              ) : (
                <div className="space-y-3">
                  {filtered.map((it) => (
                    <article
                      key={it.id}
                      className="p-3 border shadow-sm rounded-xl border-base-300 bg-base-100"
                    >
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <h5 className="flex-1 min-w-0 text-sm font-semibold break-words">
                          {it.title || "Sin título"}
                        </h5>
                      </div>

                      <div className="p-3 mb-3 overflow-y-auto text-sm leading-relaxed break-words whitespace-pre-wrap rounded-lg max-h-32 bg-base-200 opacity-90">
                        {it.text}
                      </div>

                      {renderActions(it, true)}
                    </article>
                  ))}
                </div>
              )}
            </div>

            <div className="flex-1 hidden min-h-0 px-4 pb-4 overflow-hidden md:block lg:px-0 lg:pb-0">
              <div className="h-full overflow-y-auto border rounded-xl border-base-300 overscroll-contain">
                <table className="table table-fixed table-zebra table-pin-rows">
                  <thead>
                    <tr>
                      <th className="w-40 bg-base-200 text-base-content">
                        Título
                      </th>
                      <th className="bg-base-200 text-base-content">
                        Contenido
                      </th>
                      <th className="w-40 text-right bg-base-200 text-base-content">
                        Acciones
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {loading ? (
                      <tr>
                        <td colSpan={3} className="py-6 text-center">
                          Cargando…
                        </td>
                      </tr>
                    ) : filtered.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="py-6 text-center">
                          {emptyState}
                        </td>
                      </tr>
                    ) : (
                      filtered.map((it) => (
                        <tr key={it.id}>
                          <td className="align-top">
                            <div className="font-medium break-words">
                              {it.title || "Sin título"}
                            </div>
                          </td>

                          <td className="align-top">
                            <div className="pr-1 overflow-y-auto break-words whitespace-pre-wrap max-h-56">
                              {it.text}
                            </div>
                          </td>

                          <td className="align-top">
                            {renderActions(it, false)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </div>

        <footer className="shrink-0 border-t border-base-300 px-3 py-2 text-[11px] opacity-60 sm:px-4 sm:text-xs">
          Solo vos podés ver y editar estas respuestas.
        </footer>
      </div>
    </div>
  );

  return typeof document !== "undefined"
    ? createPortal(modal, document.body)
    : modal;
}