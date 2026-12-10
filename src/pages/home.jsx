import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { signOut } from "firebase/auth";
import { doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { CalendarDays, LogOut } from "lucide-react";
import { auth, db, ensurePushToken, listenForegroundMessages } from "../firebase";
import { useAuthState } from "../hooks/useAuthState.js";
import usePresence from "../hooks/usePresence";
import AdminPanel from "../components/AdminPanel.jsx";
import AgendaCalendario from "../components/AgendaCalendario.jsx";
import ThemeToggle from "../components/ThemeToggle.jsx";
import SellerWorkspace from "../components/orders/SellerWorkspace.jsx";
import DriverOrdersWorkspace from "../components/orders/DriverOrdersWorkspace.jsx";
import { isAdminUser } from "../lib/userAccess.js";

export default function Home() {
  const { user } = useAuthState();
  const navigate = useNavigate();
  const { convId } = useParams();
  const [showAgenda, setShowAgenda] = useState(false);
  const [resolvedRole, setResolvedRole] = useState({ ready: false, role: "unknown" });

  usePresence({ getSellerPhone: () => null });

  useEffect(() => {
    if (!user) return undefined;
    ensurePushToken();
    let unsubscribe = () => {};
    (async () => {
      unsubscribe = await listenForegroundMessages((info) => {
        console.log("[FCM] foreground:", info);
      });
    })();
    const onServiceWorkerMessage = (event) => {
      if (event?.data?.__SW_NAVIGATE__) {
        navigate(event.data.__SW_NAVIGATE__, { replace: false });
      }
    };
    navigator.serviceWorker?.addEventListener?.("message", onServiceWorkerMessage);
    return () => {
      unsubscribe?.();
      navigator.serviceWorker?.removeEventListener?.("message", onServiceWorkerMessage);
    };
  }, [navigate, user]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "Escape") setShowAgenda(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!user?.uid) {
      setResolvedRole({ ready: false, role: "unknown" });
      return () => { cancelled = true; };
    }
    (async () => {
      try {
        const tokenResult = await user.getIdTokenResult(true).catch(() => user.getIdTokenResult().catch(() => null));
        const claims = tokenResult?.claims || {};
        const claimRole = String(claims.role || "").toLowerCase();
        const isAdmin = Boolean(
          isAdminUser({ email: user.email, profile: {} }) ||
          claims.admin === true ||
          claims.isAdmin === true ||
          claims.supervisor === true ||
          claimRole === "admin" ||
          claimRole === "supervisor"
        );
        const role = isAdmin ? "admin" : claimRole === "repartidor" ? "repartidor" : tokenResult ? "seller" : "unknown";
        if (!cancelled) setResolvedRole({ ready: true, role });
      } catch (error) {
        console.warn("No se pudo resolver el rol del usuario:", error);
        if (!cancelled) {
          setResolvedRole({ ready: true, role: isAdminUser({ email: user.email, profile: {} }) ? "admin" : "unknown" });
        }
      }
    })();
    return () => { cancelled = true; };
  }, [user]);

  const isAdmin = resolvedRole.role === "admin";
  const isDriver = resolvedRole.role === "repartidor";
  const decodedConversationId = convId ? decodeURIComponent(convId) : "";

  const logout = async () => {
    try {
      const uid = auth.currentUser?.uid;
      if (uid) {
        await updateDoc(doc(db, "users", uid), {
          online: false,
          lastSeen: serverTimestamp(),
        });
      }
    } catch (error) {
      console.warn("No se pudo actualizar la presencia antes de salir:", error);
    }
    await signOut(auth);
    navigate("/", { replace: true });
  };

  const handleConversationChange = (id) => {
    navigate(id ? `/home/${encodeURIComponent(id)}` : "/home", { replace: false });
  };

  return (
    <div className="flex flex-col h-full app-shell text-base-content">
      <header className="flex items-center justify-between gap-3 p-3 border-b md:px-5 md:py-4 bg-base-100/90 border-base-300 backdrop-blur-xl">
        <div className="min-w-0">
          <h1 className="text-lg font-semibold tracking-tight truncate md:text-xl">
            {isAdmin ? "Administración CRM" : isDriver ? "Reparto CRM" : "CRM Comercial"}
          </h1>
          <p className="text-xs truncate opacity-60">{user?.email} {resolvedRole.role !== "unknown" ? `(${resolvedRole.role})` : ""}</p>
        </div>
        <div className="flex items-center gap-1.5 md:gap-2">
          {!isDriver ? <button className="btn btn-sm btn-outline" onClick={() => setShowAgenda(true)} title="Abrir agenda">
            <CalendarDays className="w-4 h-4" /><span className="hidden sm:inline">Agenda</span>
          </button> : null}
          <ThemeToggle showText={false} />
          <button className="btn btn-sm btn-ghost" onClick={logout} title="Cerrar sesión">
            <LogOut className="w-4 h-4" /><span className="hidden sm:inline">Salir</span>
          </button>
        </div>
      </header>

      <div className="flex-1 min-h-0">
        {!resolvedRole.ready ? (
          <div className="flex items-center justify-center h-full"><span className="loading loading-spinner loading-lg" /></div>
        ) : isAdmin ? (
          <AdminPanel />
        ) : isDriver ? (
          <DriverOrdersWorkspace />
        ) : resolvedRole.role === "seller" ? (
          <SellerWorkspace
            initialConversationId={decodedConversationId}
            onConversationChange={handleConversationChange}
          />
        ) : (
          <div role="alert" className="m-6 alert alert-error"><span>No se pudo verificar tu rol. Actualizá la sesión o volvé a ingresar.</span></div>
        )}
      </div>

      {showAgenda ? (
        <div className="modal modal-open">
          <div className="w-11/12 max-w-6xl modal-box">
            <div className="flex items-center justify-between gap-3 mb-2">
              <h3 className="text-lg font-bold">Agenda del vendedor</h3>
              <button className="btn btn-sm btn-outline" onClick={() => setShowAgenda(false)} aria-label="Cerrar">✕</button>
            </div>
            <div className="h-[70vh] overflow-auto"><AgendaCalendario /></div>
          </div>
          <div className="modal-backdrop" onClick={() => setShowAgenda(false)}><button>close</button></div>
        </div>
      ) : null}
    </div>
  );
}
