// src/components/chatwindow/chat/ChatComposer.jsx
import React, { useEffect, useState } from "react";
import QuickRepliesBar from "../../QuickRepliesBar.jsx";
import AudioRecorderButton from "../../AudioRecorderButton.jsx";
import EmojiPickerLite from "../../EmojiPickerLite.jsx";

import {
    Paperclip,
    Send as SendIcon,
    Smile,
    Image as ImageIcon,
    FileAudio2,
    FileText,
    MapPin,
} from "lucide-react";

export default function ChatComposer({
    conversationId,

    canWrite,

    text,
    setText,
    sending,

    doSend,
    onSendLocation,

    replyTo,
    cancelReplyTo,

    selectedImage,
    setSelectedImage,
    selectedAudio,
    setSelectedAudio,
    selectedDoc,
    setSelectedDoc,

    showAttachMenu,
    setShowAttachMenu,
    showEmojiPicker,
    setShowEmojiPicker,
    setTyping,

    textareaRef,
    attachBtnRef,
    emojiPickerRef,
    emojiBtnRef,
    imageInputRef,
    audioInputRef,
    docInputRef,

    onPickImage,
    onPickAudio,
    onPickDocument,

    sendManual24hTemplate,
    setShowCombos,
    setShowImagenesGuardadas,
}) {
    const canSendNow = !!text.trim() || !!selectedImage || !!selectedAudio || !!selectedDoc;

    const [showLocationModal, setShowLocationModal] = useState(false);
    const [locationLink, setLocationLink] = useState("");
    const [locationLabel, setLocationLabel] = useState("Ubicación");
    const [locationError, setLocationError] = useState("");
    const [gettingLocation, setGettingLocation] = useState(false);

    const normalizeLocationValue = (value) => {
        const raw = String(value || "").trim();
        if (!raw) return "";

        if (/^https?:\/\//i.test(raw)) {
            return raw;
        }

        const coords = raw.match(/(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)/);
        if (coords) {
            return `https://www.google.com/maps?q=${coords[1]},${coords[2]}`;
        }

        return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(raw)}`;
    };

    const resetLocationModal = () => {
        setShowLocationModal(false);
        setLocationLink("");
        setLocationLabel("Ubicación");
        setLocationError("");
        setGettingLocation(false);
    };

    const handleUseCurrentLocation = () => {
        setLocationError("");

        if (typeof navigator === "undefined" || !navigator.geolocation) {
            setLocationError(
                "Este navegador no permite obtener la ubicación actual. Pegá un link de Google Maps manualmente."
            );
            return;
        }

        setGettingLocation(true);

        navigator.geolocation.getCurrentPosition(
            (position) => {
                const lat = Number(position.coords.latitude).toFixed(6);
                const lng = Number(position.coords.longitude).toFixed(6);

                setLocationLink(`https://www.google.com/maps?q=${lat},${lng}`);
                setGettingLocation(false);
            },
            () => {
                setGettingLocation(false);
                setLocationError(
                    "No se pudo obtener la ubicación. Revisá los permisos del navegador o pegá un link manual."
                );
            },
            {
                enableHighAccuracy: true,
                timeout: 12000,
                maximumAge: 30000,
            }
        );
    };

    const handleSendLocation = async () => {
        const link = normalizeLocationValue(locationLink);

        if (!link) {
            setLocationError("Pegá un link, una dirección o usá la ubicación actual.");
            return;
        }

        if (typeof onSendLocation !== "function") {
            setLocationError("No está configurado el envío de ubicación.");
            return;
        }

        try {
            setLocationError("");
            await onSendLocation({
                link,
                label: locationLabel,
            });
            resetLocationModal();
        } catch (e) {
            setLocationError(e?.message || "No se pudo enviar la ubicación.");
        }
    };

    // ✅ autoresize estilo compacto (sube hasta un límite)
    useEffect(() => {
        const el = textareaRef.current;
        if (!el) return;

        const MIN = 40;
        const MAX = 120; // ✅ más compacto (antes 160)

        const raw = String(el.value ?? "");
        const hasText = raw.trim().length > 0;

        el.style.height = "auto";

        if (!hasText) {
            el.style.height = `${MIN}px`;
            el.style.overflowY = "hidden";
            return;
        }

        const next = Math.min(MAX, Math.max(MIN, el.scrollHeight));
        el.style.height = `${next}px`;
        el.style.overflowY = next >= MAX ? "auto" : "hidden";
    }, [text, textareaRef]);

    const onMsgKeyDown = (e) => {
        if (e.key === "Enter" && !e.shiftKey && !e.ctrlKey && !e.altKey) {
            e.preventDefault();
            doSend();
        }
    };

    const insertEmojiAtCursor = (emoji) => {
        const textarea = textareaRef.current;
        if (!textarea) return;
        const start = textarea.selectionStart ?? text.length;
        const end = textarea.selectionEnd ?? text.length;
        const newText = text.slice(0, start) + emoji.native + text.slice(end);
        setText(newText);
        requestAnimationFrame(() => {
            const p = start + emoji.native.length;
            textarea.setSelectionRange(p, p);
            textarea.focus();
        });
    };

    const onPickQuick = (t) => {
        if (!t) return;
        setText((prev) => (prev ? (prev.endsWith("\n") ? prev : prev + "\n") + t : t));
        requestAnimationFrame(() => textareaRef.current?.focus());
    };

    return (
        <div className="sticky bottom-0 border-t chat-composer-surface chat-safe-area-bottom">
            {/* ✅ compacto */}
            <div className="px-2 py-2 md:px-3 md:py-3">
                <div className="flex flex-col w-full gap-2 mx-auto max-w-none">
                    {/* ✅ Quick replies: estilo “barra” (lo más posible desde acá) */}
                    <div className="px-2 -mx-2 overflow-x-auto no-scrollbar">
                        <QuickRepliesBar onPick={onPickQuick} />
                    </div>

                    {/* Capsule compacto */}
                    <div
                        className={[
                            "relative flex items-end gap-2",
                            "px-2 py-2",
                            "border border-base-300",
                            "shadow-sm",
                            "rounded-full",
                            "bg-base-100/70",
                            "chat-composer-capsule",
                        ].join(" ")}
                    >
                        {/* selected pills (arriba de la cápsula) */}
                        {(selectedImage || selectedAudio || selectedDoc) && (
                            <div className="absolute inset-x-2 -top-14">
                                <div className="flex flex-wrap items-center gap-2 text-xs opacity-90">
                                    {selectedImage && (
                                        <div className="flex items-center gap-1 px-2 py-1 border rounded-full border-base-300 bg-base-100 chat-composer-pill">
                                            <ImageIcon className="w-4 h-4 chat-pill-icon-image" />
                                            <span className="truncate max-w-28">{selectedImage.name}</span>
                                            <button
                                                className="btn btn-ghost btn-xs"
                                                onClick={() => setSelectedImage(null)}
                                                title="Quitar"
                                                type="button"
                                            >
                                                ✕
                                            </button>
                                        </div>
                                    )}

                                    {selectedAudio && (
                                        <div className="flex items-center gap-1 px-2 py-1 border rounded-full border-base-300 bg-base-100 chat-composer-pill">
                                            <FileAudio2 className="w-4 h-4 chat-pill-icon-audio" />
                                            <span className="truncate max-w-28">{selectedAudio.name}</span>
                                            <button
                                                className="btn btn-ghost btn-xs"
                                                onClick={() => setSelectedAudio(null)}
                                                title="Quitar"
                                                type="button"
                                            >
                                                ✕
                                            </button>
                                        </div>
                                    )}

                                    {selectedDoc && (
                                        <div className="flex items-center gap-1 px-2 py-1 border rounded-full border-base-300 bg-base-100 chat-composer-pill">
                                            <FileText className="w-4 h-4 chat-pill-icon-doc" />
                                            <span className="truncate max-w-28">{selectedDoc.name}</span>
                                            <button
                                                className="btn btn-ghost btn-xs"
                                                onClick={() => setSelectedDoc(null)}
                                                title="Quitar"
                                                type="button"
                                            >
                                                ✕
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* reply chip */}
                        {replyTo && (
                            <div className="absolute flex items-center justify-between px-3 py-1 text-xs border left-2 right-2 -top-10 rounded-xl bg-base-100/90 border-base-300 chat-composer-reply">
                                <div className="truncate">Respondiendo: {replyTo.textPreview}</div>
                                <button
                                    className="btn btn-ghost btn-xs"
                                    onClick={cancelReplyTo}
                                    title="Cancelar respuesta"
                                    type="button"
                                >
                                    ✕
                                </button>
                            </div>
                        )}

                        {/* hidden inputs */}
                        <input
                            ref={imageInputRef}
                            type="file"
                            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                            hidden
                            onChange={onPickImage}
                        />

                        <input
                            ref={audioInputRef}
                            type="file"
                            accept=".mp3,.ogg,.m4a,.webm,audio/mpeg,audio/ogg,audio/mp4,audio/webm"
                            hidden
                            onChange={onPickAudio}
                        />

                        <input
                            ref={docInputRef}
                            type="file"
                            accept="application/pdf"
                            hidden
                            onChange={onPickDocument}
                        />

                        {/* LEFT ACTIONS (CRM: en fila, no columna) */}
                        <div className="flex items-center gap-1.5 shrink-0">
                            {/* Emoji */}
                            <div className="relative">
                                <button
                                    ref={emojiBtnRef}
                                    type="button"
                                    className="btn btn-circle btn-sm btn-ghost"
                                    title="Emojis"
                                    onClick={() => setShowEmojiPicker((v) => !v)}
                                    disabled={!canWrite}
                                >
                                    <Smile className="w-5 h-5" />
                                </button>

                                {showEmojiPicker && (
                                    <div
                                        ref={emojiPickerRef}
                                        className="absolute bottom-[120%] left-[1500%] z-[9999]"
                                        style={{ transformOrigin: "bottom left" }}
                                    >
                                        <div className="border shadow-lg rounded-box bg-base-100 border-base-300">
                                            <EmojiPickerLite
                                                onPick={(e) => {
                                                    insertEmojiAtCursor({ native: e });
                                                    setShowEmojiPicker(false);
                                                }}
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Attach */}
                            <div className="relative">
                                <button
                                    ref={attachBtnRef}
                                    type="button"
                                    className="btn btn-circle btn-sm btn-ghost"
                                    disabled={!canWrite || sending}
                                    onClick={() => setShowAttachMenu((v) => !v)}
                                    aria-haspopup="menu"
                                    aria-expanded={showAttachMenu}
                                    title="Adjuntar"
                                >
                                    <Paperclip className="w-5 h-5" />
                                </button>

                                {showAttachMenu && (
                                    <div
                                        id="attach-menu"
                                        className="absolute bottom-[120%] left-0 z-50 w-56 p-1 border shadow-md rounded-xl bg-base-100 border-base-300 chat-composer-menu"
                                    >
                                        <button
                                            className="justify-start w-full gap-2 btn btn-ghost btn-sm"
                                            onClick={() => imageInputRef.current?.click()}
                                            disabled={!canWrite || sending}
                                            type="button"
                                        >
                                            <ImageIcon className="w-4 h-4" /> Imagen
                                        </button>

                                        <button
                                            className="justify-start w-full gap-2 btn btn-ghost btn-sm"
                                            onClick={() => {
                                                setShowImagenesGuardadas(true);
                                                setShowAttachMenu(false);
                                            }}
                                            disabled={!canWrite || sending}
                                            type="button"
                                        >
                                            <ImageIcon className="w-4 h-4" /> Imágenes guardadas
                                        </button>

                                        <button
                                            className="justify-start w-full gap-2 btn btn-ghost btn-sm"
                                            onClick={() => audioInputRef.current?.click()}
                                            disabled={!canWrite || sending}
                                            type="button"
                                        >
                                            <FileAudio2 className="w-4 h-4" /> Audio
                                        </button>

                                        <button
                                            className="justify-start w-full gap-2 btn btn-ghost btn-sm"
                                            onClick={() => docInputRef.current?.click()}
                                            disabled={!canWrite || sending}
                                            type="button"
                                        >
                                            <FileText className="w-4 h-4" /> Documento
                                        </button>

                                        <button
                                            className="justify-start w-full gap-2 btn btn-ghost btn-sm"
                                            onClick={() => {
                                                setShowAttachMenu(false);
                                                setShowLocationModal(true);
                                            }}
                                            disabled={!canWrite || sending}
                                            type="button"
                                        >
                                            <MapPin className="w-4 h-4" /> Ubicación
                                        </button>

                                        <div className="my-1 border-t chat-composer-divider border-base-300" />

                                        <button
                                            className="justify-start w-full btn btn-ghost btn-sm"
                                            disabled={!canWrite || sending}
                                            onClick={sendManual24hTemplate}
                                            type="button"
                                        >
                                            Plantilla 24 h
                                        </button>

                                        <button
                                            className="justify-start w-full btn btn-ghost btn-sm"
                                            disabled={!canWrite}
                                            onClick={() => setShowCombos(true)}
                                            type="button"
                                        >
                                            Enviar Combos
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* TEXTAREA (compacto: transparente dentro de la cápsula) */}
                        <textarea
                            ref={textareaRef}
                            rows={1}
                            className={[
                                "textarea textarea-ghost flex-1 min-w-0 resize-none border-0",
                                "!p-2",
                                "min-h-[40px] max-h-[120px]",
                                "leading-relaxed text-[16px]",
                                "bg-transparent",
                                "chat-composer-textarea",
                            ].join(" ")}
                            placeholder={canWrite ? "Escribí un mensaje…" : "Conversación asignada a otro agente"}
                            value={text}
                            onChange={(e) => {
                                setText(e.target.value);
                                setTyping(true);
                            }}
                            onKeyDown={onMsgKeyDown}
                            onFocus={() => setTyping(true)}
                            onBlur={() => setTyping(false)}
                            disabled={!canWrite}
                            autoComplete="off"
                            autoCorrect="on"
                            autoCapitalize="sentences"
                            spellCheck={true}
                        />

                        {/* RIGHT ACTION (CRM: botón circular) */}
                        {canSendNow ? (
                            <button
                                onClick={doSend}
                                type="button"
                                disabled={!canWrite || sending}
                                className="btn btn-circle btn-primary btn-sm shrink-0"
                                title="Enviar"
                            >
                                <SendIcon className="w-5 h-5" />
                            </button>
                        ) : (
                            <div className="shrink-0">
                                <AudioRecorderButton
                                    conversationId={conversationId}
                                    canWrite={canWrite && !sending}
                                    iconOnly
                                />
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {showLocationModal && (
                <div className="fixed inset-0 z-[9999] flex items-end justify-center p-3 bg-black/45 sm:items-center">
                    <div className="w-full max-w-md p-4 border shadow-xl rounded-2xl bg-base-100 border-base-300">
                        <div className="flex items-start justify-between gap-3 mb-3">
                            <div>
                                <h3 className="text-base font-semibold">Enviar ubicación</h3>
                                <p className="mt-1 text-xs opacity-70">
                                    Podés usar la ubicación actual del dispositivo o pegar un link/dirección de Google Maps.
                                </p>
                            </div>

                            <button
                                type="button"
                                className="btn btn-ghost btn-sm btn-circle"
                                onClick={resetLocationModal}
                                disabled={sending}
                                title="Cerrar"
                            >
                                ✕
                            </button>
                        </div>

                        <div className="space-y-3">
                            <label className="form-control">
                                <span className="mb-1 text-xs font-medium opacity-80">Título del mensaje</span>
                                <input
                                    className="w-full input input-bordered input-sm"
                                    value={locationLabel}
                                    onChange={(e) => setLocationLabel(e.target.value)}
                                    placeholder="Ej: Ubicación del local"
                                    disabled={sending}
                                />
                            </label>

                            <label className="form-control">
                                <span className="mb-1 text-xs font-medium opacity-80">
                                    Link, coordenadas o dirección
                                </span>
                                <textarea
                                    className="w-full textarea textarea-bordered min-h-20"
                                    value={locationLink}
                                    onChange={(e) => setLocationLink(e.target.value)}
                                    placeholder="Ej: https://maps.app.goo.gl/... o -31.420083,-64.188776"
                                    disabled={sending}
                                />
                            </label>

                            {locationError && (
                                <div className="text-xs alert alert-warning">
                                    {locationError}
                                </div>
                            )}

                            <div className="flex flex-col gap-2 sm:flex-row sm:justify-between">
                                <button
                                    type="button"
                                    className="gap-2 btn btn-outline btn-sm"
                                    onClick={handleUseCurrentLocation}
                                    disabled={!canWrite || sending || gettingLocation}
                                >
                                    <MapPin className="w-4 h-4" />
                                    {gettingLocation ? "Buscando ubicación..." : "Usar ubicación actual"}
                                </button>

                                <div className="flex justify-end gap-2">
                                    <button
                                        type="button"
                                        className="btn btn-ghost btn-sm"
                                        onClick={resetLocationModal}
                                        disabled={sending}
                                    >
                                        Cancelar
                                    </button>

                                    <button
                                        type="button"
                                        className="btn btn-primary btn-sm"
                                        onClick={handleSendLocation}
                                        disabled={!canWrite || sending || gettingLocation}
                                    >
                                        Enviar ubicación
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}