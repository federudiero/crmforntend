// src/firebase.js
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore, doc, setDoc, updateDoc, arrayUnion, getDoc } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { getDatabase } from "firebase/database";
import { getMessaging, getToken, onMessage, isSupported } from "firebase/messaging";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

// RTDB para presencia por conversación.
export const rtdb = getDatabase(app);

// Storage con try/catch para que un bucket mal configurado no deje el CRM en pantalla negra.
let storage = null;
try {
  if (firebaseConfig.storageBucket) {
    storage = getStorage(app);
  } else {
    console.warn("Storage bucket no configurado:", firebaseConfig.storageBucket);
  }
} catch (error) {
  console.error("Error inicializando Firebase Storage:", error?.message || error);
}
export { storage };

// =============================
// Firebase Cloud Messaging (FCM)
// =============================
export const VAPID_KEY = import.meta.env.VITE_FIREBASE_VAPID_KEY || "";

/**
 * Registra /sw.js únicamente para notificaciones.
 * No cachea index.html ni assets de Vite para evitar que usuarios queden pegados a versiones viejas.
 */
async function ensureServiceWorker() {
  try {
    if (!("serviceWorker" in navigator)) return null;

    const existing = await navigator.serviceWorker.getRegistration("/sw.js");
    const registration = existing || (await navigator.serviceWorker.register("/sw.js", { scope: "/" }));

    await navigator.serviceWorker.ready;
    return registration;
  } catch (error) {
    console.warn("SW registro/ready falló:", error?.message || error);
    return null;
  }
}

/** messagingPromise: inicializa FCM si el navegador lo soporta. */
export const messagingPromise = (async () => {
  try {
    const supported = await isSupported();
    if (!supported) {
      console.warn("FCM no soportado por este navegador");
      return null;
    }

    await ensureServiceWorker();

    const messaging = getMessaging(app);

    // Listener de mensajes foreground. Tu UI puede añadir toasts encima de esto.
    onMessage(messaging, (payload) => {
      console.log("FCM foreground message", payload);
    });

    return messaging;
  } catch (error) {
    console.warn("Fallo inicializando FCM:", error?.message || error);
    return null;
  }
})();

/** Pide permiso, obtiene token y lo guarda en users/{uid}/meta/push.tokens. */
export async function ensurePushToken() {
  try {
    const user = auth.currentUser;
    if (!user) return null;

    if (!("Notification" in window)) {
      console.warn("Este navegador no soporta Notification API");
      return null;
    }

    const perm = await Notification.requestPermission();
    if (perm !== "granted") return null;

    const messaging = await messagingPromise;
    if (!messaging) return null;

    if (!VAPID_KEY) {
      console.warn("VAPID_KEY faltante: configure VITE_FIREBASE_VAPID_KEY");
      return null;
    }

    const reg = await ensureServiceWorker();
    const token = await getToken(messaging, {
      vapidKey: VAPID_KEY,
      serviceWorkerRegistration: reg || (await navigator.serviceWorker.ready),
    });

    if (!token) {
      console.log("No se obtuvo token FCM");
      return null;
    }

    const ref = doc(db, "users", user.uid, "meta", "push");
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, { tokens: [token], updatedAt: Date.now() });
    } else {
      await updateDoc(ref, { tokens: arrayUnion(token), updatedAt: Date.now() });
    }

    console.log("[FCM] token ok:", `${token.slice(0, 10)}…`);
    return token;
  } catch (error) {
    console.warn("[FCM] token error:", error?.message || error);
    return null;
  }
}

/** Suscripción opcional para manejar UI cuando llegan mensajes en foreground. */
export async function listenForegroundMessages(onNotify) {
  const messaging = await messagingPromise;
  if (!messaging) return () => {};

  const unsub = onMessage(messaging, (payload) => {
    const n = payload.notification || {};
    const d = payload.data || {};
    onNotify?.({
      title: n.title || "Nuevo mensaje",
      body: n.body || "",
      conversationId: d.conversationId || d.convId || null,
    });
  });

  return unsub;
}
