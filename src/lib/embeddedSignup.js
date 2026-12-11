const FACEBOOK_SDK_ID = "facebook-jssdk";
const FACEBOOK_SDK_URL = "https://connect.facebook.net/es_LA/sdk.js";
const FINISH_EVENT = "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING";

function numericId(value) {
  const text = String(value || "").trim();
  return /^\d{8,25}$/.test(text) ? text : "";
}

export function isMetaOrigin(origin) {
  try {
    const url = new URL(origin);
    const hostname = url.hostname.toLowerCase();
    return url.protocol === "https:" && (hostname === "facebook.com" || hostname.endsWith(".facebook.com"));
  } catch {
    return false;
  }
}

export function parseEmbeddedSignupMessage(event) {
  if (!isMetaOrigin(event?.origin)) return null;
  try {
    const raw = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
    if (!raw || raw.type !== "WA_EMBEDDED_SIGNUP") return null;
    const data = raw.data && typeof raw.data === "object" ? raw.data : {};
    const messagingAccountIds = Array.isArray(data.messaging_account_ids)
      ? data.messaging_account_ids
      : [];
    return {
      event: String(raw.event || ""),
      wabaId: numericId(data.waba_id || data.wabaId || messagingAccountIds[0]),
      phoneNumberId: numericId(data.phone_number_id || data.phoneNumberId),
      businessId: numericId(data.business_id || data.businessId),
      isOnBizApp: data.is_on_biz_app === true,
      currentStep: String(data.current_step || ""),
      errorCode: String(data.error_code || ""),
      errorMessage: String(data.error_message || data.errorMessage || ""),
    };
  } catch {
    return null;
  }
}

export function isUsableSignupSession(session, now = Date.now(), minimumValidityMs = 45_000) {
  const expiresAt = new Date(session?.expiresAt || "").getTime();
  return Boolean(
    /^\d{8,25}$/.test(String(session?.appId || "")) &&
    /^\d{8,25}$/.test(String(session?.configId || "")) &&
    /^v\d+\.\d+$/.test(String(session?.version || "")) &&
    /^[A-Za-z0-9_-]{32,128}$/.test(String(session?.sessionId || "")) &&
    Number.isFinite(expiresAt) &&
    expiresAt > now + minimumValidityMs
  );
}

export function createFacebookSdkLoader({
  windowRef = globalThis.window,
  documentRef = globalThis.document,
  timeoutMs = 15_000,
} = {}) {
  let sdkPromise = null;
  let initializedFor = "";

  function initialize(FB, appId, version) {
    if (!FB || typeof FB.init !== "function" || typeof FB.login !== "function") {
      throw new Error("Meta no inicializó correctamente su SDK");
    }
    const key = `${appId}:${version}`;
    if (initializedFor !== key) {
      FB.init({ appId, cookie: true, xfbml: false, autoLogAppEvents: true, version });
      initializedFor = key;
    }
    return FB;
  }

  return function loadFacebookSdk({ appId, version }) {
    if (!windowRef || !documentRef) return Promise.reject(new Error("El SDK de Meta requiere un navegador"));
    if (windowRef.FB) {
      try {
        return Promise.resolve(initialize(windowRef.FB, appId, version));
      } catch (error) {
        return Promise.reject(error);
      }
    }
    if (!sdkPromise) {
      sdkPromise = new Promise((resolve, reject) => {
        let settled = false;
        const finish = (error) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          if (error) {
            sdkPromise = null;
            reject(error);
            return;
          }
          try {
            resolve(initialize(windowRef.FB, appId, version));
          } catch (initializationError) {
            sdkPromise = null;
            reject(initializationError);
          }
        };
        const timer = setTimeout(() => finish(new Error("Meta demoró demasiado en cargar su SDK")), timeoutMs);
        const previousAsyncInit = windowRef.fbAsyncInit;
        windowRef.fbAsyncInit = function facebookSdkReady() {
          try {
            if (typeof previousAsyncInit === "function") previousAsyncInit();
          } finally {
            finish();
          }
        };

        let script = documentRef.getElementById(FACEBOOK_SDK_ID);
        if (!script) {
          script = documentRef.createElement("script");
          script.id = FACEBOOK_SDK_ID;
          script.src = FACEBOOK_SDK_URL;
          script.async = true;
          script.defer = true;
          script.crossOrigin = "anonymous";
          documentRef.body.appendChild(script);
        }
        script.addEventListener("load", () => {
          if (windowRef.FB) finish();
        }, { once: true });
        script.addEventListener("error", () => finish(new Error("No se pudo cargar el SDK de Meta")), { once: true });
      });
    }
    return sdkPromise.then((FB) => initialize(FB, appId, version));
  };
}

export const loadFacebookSdk = createFacebookSdkLoader();

export function createFacebookLoginCallback(coordinator) {
  return function facebookLoginCallback(response) {
    coordinator.acceptLogin(response);
  };
}

export function openEmbeddedSignup(
  FB,
  callback,
  config,
  userActivation = globalThis.navigator?.userActivation
) {
  if (!FB || typeof FB.login !== "function") {
    throw new Error("Meta no inicializó correctamente su SDK");
  }
  if (typeof callback !== "function") {
    throw new Error("Meta requiere un callback válido para iniciar Embedded Signup");
  }
  if (userActivation && userActivation.isActive !== true) {
    throw new Error("El navegador perdió la activación del clic. Volvé a presionar Conectar WhatsApp Business.");
  }
  FB.login(callback, {
    config_id: config.configId,
    response_type: "code",
    override_default_response_type: true,
    extras: {
      setup: {},
      featureType: config.mode || "whatsapp_business_app_onboarding",
      sessionInfoVersion: config.sessionInfoVersion || "3",
    },
  });
}

export function createPopupOpeningGuard({
  windowRef = globalThis.window,
  onOpened = () => {},
  onBlocked,
  setTimer = setTimeout,
  clearTimer = clearTimeout,
  timeoutMs = 5_000,
} = {}) {
  if (!windowRef?.addEventListener || !windowRef?.removeEventListener || typeof onBlocked !== "function") {
    throw new Error("No se pudo supervisar la apertura de Meta");
  }

  let settled = false;
  let timer = null;
  const cleanup = () => {
    if (timer) clearTimer(timer);
    timer = null;
    windowRef.removeEventListener("blur", handleBlur);
  };
  const settle = (handler) => {
    if (settled) return;
    settled = true;
    cleanup();
    handler();
  };
  const handleBlur = () => settle(onOpened);

  windowRef.addEventListener("blur", handleBlur, { once: true });
  timer = setTimer(() => settle(onBlocked), timeoutMs);

  return Object.freeze({
    cancel() {
      if (settled) return;
      settled = true;
      cleanup();
    },
    isSettled() {
      return settled;
    },
  });
}

export function createEmbeddedSignupCoordinator({
  onReady,
  onCancel,
  onError,
  onWaiting = () => {},
  setTimer = setTimeout,
  clearTimer = clearTimeout,
  flowTimeoutMs = 4 * 60 * 1000,
  partialTimeoutMs = 20_000,
  cancellationDelayMs = 750,
}) {
  let code = "";
  let signupInfo = null;
  let settled = false;
  let timer = null;

  const schedule = (delay, handler) => {
    if (timer) clearTimer(timer);
    timer = setTimer(handler, delay);
  };
  const settle = (handler, value) => {
    if (settled) return;
    settled = true;
    if (timer) clearTimer(timer);
    timer = null;
    handler(value);
  };
  const timeout = () => settle(onError, new Error("Meta no entregó todos los datos del alta dentro del tiempo permitido. Volvé a intentarlo."));
  const tryReady = () => {
    if (settled) return;
    if (code && signupInfo) {
      settle(onReady, { code, ...signupInfo });
      return;
    }
    if (code || signupInfo) {
      onWaiting();
      schedule(partialTimeoutMs, timeout);
    }
  };

  schedule(flowTimeoutMs, timeout);

  return Object.freeze({
    acceptLogin(response) {
      if (settled) return;
      code = String(response?.authResponse?.code || "").trim();
      if (code) {
        tryReady();
        return;
      }
      schedule(cancellationDelayMs, () => {
        if (signupInfo) {
          settle(onError, new Error("Meta confirmó el número pero no entregó el código OAuth. Repetí el proceso y presioná Finalizar."));
        } else {
          settle(onCancel, response);
        }
      });
    },
    acceptMessage(info) {
      if (settled || !info) return;
      if (info.event === "CANCEL") {
        settle(onCancel, info);
        return;
      }
      if (info.event === "ERROR") {
        settle(onError, new Error(info.errorMessage || "Meta informó un error durante el alta."));
        return;
      }
      if (info.event !== FINISH_EVENT) return;
      if (!info.wabaId || !info.phoneNumberId) {
        settle(onError, new Error("Meta no confirmó un número elegible para Coexistence."));
        return;
      }
      signupInfo = info;
      tryReady();
    },
    cancel() {
      if (timer) clearTimer(timer);
      timer = null;
      settled = true;
    },
    isSettled() {
      return settled;
    },
  });
}
