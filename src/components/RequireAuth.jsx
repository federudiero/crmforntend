// src/components/RequireAuth.jsx
import { useEffect, useRef, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { collection, doc, onSnapshot, query, where } from "firebase/firestore";
import { signOut } from "firebase/auth";
import { useAuthState } from "../hooks/useAuthState.js";
import { auth, db } from "../firebase";
import NotificationsSetup from "./NotificationsSetup.jsx";
import AppLoadingScreen from "./AppLoadingScreen.jsx";
import {
  dedupeVendorRows,
  isEffectivelyActive,
  normalizeEmail,
} from "../lib/userAccess";

export default function RequireAuth() {
  const { user, loading } = useAuthState();
  const loc = useLocation();

  const [accessLoading, setAccessLoading] = useState(true);
  const [allowed, setAllowed] = useState(null);
  const [accessError, setAccessError] = useState("");
  const signoutDoneRef = useRef(false);

  useEffect(() => {
    signoutDoneRef.current = false;
    setAccessError("");

    if (!user?.uid) {
      setAccessLoading(false);
      setAllowed(null);
      return undefined;
    }

    setAccessLoading(true);
    setAllowed(null);

    let profile = {};
    let vendorRowsByUid = [];
    let vendorRowsByEmail = [];
    let isMounted = true;

    const readiness = {
      profile: false,
      byUid: false,
      byEmail: !normalizeEmail(user.email),
    };

    const publish = () => {
      if (!isMounted) return;
      if (!readiness.profile || !readiness.byUid || !readiness.byEmail) return;

      const linkedRows = dedupeVendorRows([...vendorRowsByUid, ...vendorRowsByEmail]);
      setAllowed(isEffectivelyActive({ profile, vendorRows: linkedRows }));
      setAccessLoading(false);
    };

    const onAccessSnapshotError = (source) => (error) => {
      console.warn(`[RequireAuth] No se pudo leer ${source}:`, error?.message || error);
      setAccessError((current) => current || `No se pudo validar ${source}. Se continúa con datos disponibles.`);

      if (source === "users/{uid}") profile = {};
      if (source === "wabaNumbers por ownerUid") vendorRowsByUid = [];
      if (source === "wabaNumbers por owner") vendorRowsByEmail = [];

      if (source === "users/{uid}") readiness.profile = true;
      if (source === "wabaNumbers por ownerUid") readiness.byUid = true;
      if (source === "wabaNumbers por owner") readiness.byEmail = true;

      publish();
    };

    const unsubProfile = onSnapshot(
      doc(db, "users", String(user.uid)),
      (snap) => {
        profile = snap.exists() ? snap.data() || {} : {};
        readiness.profile = true;
        publish();
      },
      onAccessSnapshotError("users/{uid}")
    );

    const unsubByUid = onSnapshot(
      query(collection(db, "wabaNumbers"), where("ownerUid", "==", String(user.uid))),
      (snap) => {
        vendorRowsByUid = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        readiness.byUid = true;
        publish();
      },
      onAccessSnapshotError("wabaNumbers por ownerUid")
    );

    let unsubByEmail = () => {};
    const normalizedEmail = normalizeEmail(user.email);
    if (normalizedEmail) {
      unsubByEmail = onSnapshot(
        query(collection(db, "wabaNumbers"), where("owner", "==", normalizedEmail)),
        (snap) => {
          vendorRowsByEmail = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          readiness.byEmail = true;
          publish();
        },
        onAccessSnapshotError("wabaNumbers por owner")
      );
    }

    return () => {
      isMounted = false;
      unsubProfile();
      unsubByUid();
      unsubByEmail();
    };
  }, [user?.uid, user?.email]);

  useEffect(() => {
    if (loading) return;
    if (!user?.uid) return;
    if (accessLoading) return;
    if (allowed !== false) return;
    if (signoutDoneRef.current) return;

    signoutDoneRef.current = true;
    signOut(auth).catch((error) => {
      console.warn("No se pudo cerrar sesión luego de bloquear acceso:", error?.message || error);
    });
  }, [loading, user?.uid, accessLoading, allowed]);

  if (loading) {
    return (
      <AppLoadingScreen
        title="Cargando sesión"
        message="Esperando respuesta de Firebase Auth…"
      />
    );
  }

  if (!user) return <Navigate to="/" replace state={{ from: loc }} />;

  if (accessLoading) {
    return (
      <AppLoadingScreen
        title="Validando acceso"
        message={
          accessError ||
          "Revisando usuario, estado activo y números de WhatsApp vinculados…"
        }
      />
    );
  }

  if (allowed === false) return <Navigate to="/" replace state={{ from: loc }} />;

  if (allowed == null) {
    return (
      <AppLoadingScreen
        title="Preparando acceso"
        message="La sesión existe, pero todavía no se pudo resolver el estado de acceso…"
      />
    );
  }

  return (
    <>
      <NotificationsSetup />
      <Outlet />
    </>
  );
}
