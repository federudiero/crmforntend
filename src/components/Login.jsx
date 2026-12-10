import { useState } from "react";
import ThemeToggle from "./ThemeToggle.jsx";
import { signInWithEmailAndPassword, signOut } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "../firebase";
import { getLinkedVendorRows, isEffectivelyActive } from "../lib/userAccess";

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  const submit = async (e) => {
    e?.preventDefault?.();
    setErr("");
    setLoading(true);

    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);

      if (typeof auth?.authStateReady === "function") {
        await auth.authStateReady();
      }

      await cred.user.getIdToken(true);
      await wait(120);

      const uid = String(auth?.currentUser?.uid || cred?.user?.uid || "").trim();
      const userRef = doc(db, "users", uid);
      const userSnap = await getDoc(userRef);
      const userData = userSnap.exists() ? userSnap.data() || {} : {};
      const linkedVendorRows = await getLinkedVendorRows({
        db,
        uid,
        email: cred?.user?.email || email.trim(),
      });

      if (!isEffectivelyActive({ profile: userData, vendorRows: linkedVendorRows })) {
        await signOut(auth);
        throw new Error("Tu usuario está desactivado. Contactá al administrador.");
      }
    } catch (e) {
      setErr(e?.message || "No se pudo iniciar sesión");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex items-center justify-center w-full min-h-screen p-6 overflow-hidden app-shell text-base-content">
      <div className="absolute z-20 top-4 right-4">
        <ThemeToggle />
      </div>
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_20%_10%,rgba(124,140,248,0.20),transparent_26rem),radial-gradient(circle_at_82%_4%,rgba(56,189,248,0.14),transparent_24rem)]" />

      <form
        onSubmit={submit}
        className="relative z-10 w-full max-w-md overflow-hidden border shadow-2xl rounded-3xl border-base-300 bg-base-100/85 backdrop-blur-xl"
      >
        <div className="px-6 pt-6 pb-4">
          <div className="flex items-center gap-3">
            <div className="relative flex items-center justify-center overflow-hidden border shadow-md w-11 h-11 rounded-2xl border-base-300 bg-base-200">
              <img
                src="/icono.jpg"
                alt="Logo CRM"
                className="object-cover w-full h-full"
              />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">CRM Comercial</h1>
              <p className="text-xs opacity-60">Panel de atención y ventas</p>
            </div>
          </div>
        </div>

        <div className="px-6">
          <label className="text-sm font-medium opacity-80">Email</label>
          <div className="relative mt-1">
            <div className="absolute inset-y-0 flex items-center pointer-events-none left-3">
              <span className="opacity-60">✉️</span>
            </div>
            <input
              type="email"
              className="w-full pl-10 input input-bordered bg-base-200/80 border-base-300 focus:border-primary focus:outline-none"
              placeholder="tu@email.com"
              autoFocus
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="mt-4">
            <label className="text-sm font-medium opacity-80">
              Contraseña
            </label>
            <div className="relative flex items-center mt-1">
              <div className="absolute inset-y-0 flex items-center pointer-events-none left-3">
                <span className="opacity-60">🔒</span>
              </div>
              <input
                type={show ? "text" : "password"}
                className="w-full pl-10 pr-12 input input-bordered bg-base-200/80 border-base-300 focus:border-primary focus:outline-none"
                placeholder="••••••••"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                title={show ? "Ocultar contraseña" : "Mostrar contraseña"}
                className="absolute right-2 inline-flex items-center justify-center px-2.5 py-1.5 rounded-lg opacity-70 transition hover:opacity-100 hover:bg-base-300"
              >
                {show ? "Ocultar" : "Ver"}
              </button>
            </div>
          </div>

          {err && (
            <div className="px-3 py-2 mt-4 text-sm border alert alert-error rounded-xl">
              {err}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-5 mb-6 btn btn-primary"
          >
            {loading ? (
              <span className="inline-flex items-center gap-2">
                <span className="loading loading-spinner loading-sm" />
                Ingresando…
              </span>
            ) : (
              "Entrar"
            )}
          </button>
        </div>

        <div className="w-full h-1.5 bg-gradient-to-r from-primary via-secondary to-accent" />
      </form>
    </div>
  );
}
