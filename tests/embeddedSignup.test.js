import test from "node:test";
import assert from "node:assert/strict";
import {
  createEmbeddedSignupCoordinator,
  createFacebookLoginCallback,
  createFacebookSdkLoader,
  createPopupOpeningGuard,
  isUsableSignupSession,
  openEmbeddedSignup,
  parseEmbeddedSignupMessage,
} from "../src/lib/embeddedSignup.js";

const finish = {
  event: "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING",
  wabaId: "11111111",
  phoneNumberId: "22222222",
  businessId: "33333333",
  isOnBizApp: true,
};

function fakeTimers() {
  const pending = [];
  return {
    pending,
    setTimer(handler, delay) {
      const timer = { handler, delay, cleared: false };
      pending.push(timer);
      return timer;
    },
    clearTimer(timer) {
      if (timer) timer.cleared = true;
    },
    runNext() {
      const timer = pending.find((item) => !item.cleared);
      if (timer) {
        timer.cleared = true;
        timer.handler();
      }
    },
  };
}

function coordinatorHarness() {
  const timers = fakeTimers();
  const results = [];
  const coordinator = createEmbeddedSignupCoordinator({
    onReady: (value) => results.push(["ready", value]),
    onCancel: () => results.push(["cancel"]),
    onError: (error) => results.push(["error", error.message]),
    onWaiting: () => results.push(["waiting"]),
    setTimer: timers.setTimer,
    clearTimer: timers.clearTimer,
  });
  return { coordinator, results, timers };
}

test("acepta eventos oficiales de Meta y los formatos v4 y v5", () => {
  const v4 = parseEmbeddedSignupMessage({
    origin: "https://business.facebook.com",
    data: JSON.stringify({ type: "WA_EMBEDDED_SIGNUP", event: finish.event, data: {
      waba_id: finish.wabaId,
      phone_number_id: finish.phoneNumberId,
      business_id: finish.businessId,
    } }),
  });
  assert.equal(v4.wabaId, finish.wabaId);

  const v5 = parseEmbeddedSignupMessage({
    origin: "https://www.facebook.com",
    data: { type: "WA_EMBEDDED_SIGNUP", event: finish.event, data: {
      messaging_account_ids: [finish.wabaId],
      phone_number_id: finish.phoneNumberId,
      business_id: finish.businessId,
      is_on_biz_app: true,
    } },
  });
  assert.equal(v5.wabaId, finish.wabaId);
  assert.equal(v5.isOnBizApp, true);
  assert.equal(parseEmbeddedSignupMessage({ origin: "https://facebook.com.evil.example", data: v5 }), null);
  assert.equal(parseEmbeddedSignupMessage({ origin: "http://facebook.com", data: v5 }), null);
});

test("rechaza sesiones vencidas y acepta únicamente sesiones completas con margen", () => {
  const now = Date.parse("2026-12-10T12:00:00Z");
  const session = {
    appId: "12345678",
    configId: "87654321",
    version: "v27.0",
    sessionId: "abcdefghijklmnopqrstuvwxyzABCDEFGH123456789",
    expiresAt: "2026-12-10T12:05:00Z",
  };
  assert.equal(isUsableSignupSession(session, now), true);
  assert.equal(isUsableSignupSession({ ...session, expiresAt: "2026-12-10T12:00:30Z" }, now), false);
  assert.equal(isUsableSignupSession({ ...session, configId: "invalid" }, now), false);
});

test("coordina código OAuth y evento cuando llegan en cualquier orden", () => {
  const first = coordinatorHarness();
  first.coordinator.acceptLogin({ authResponse: { code: "oauth-code" } });
  first.coordinator.acceptMessage(finish);
  assert.equal(first.results.at(-1)[0], "ready");
  assert.equal(first.results.at(-1)[1].code, "oauth-code");

  const second = coordinatorHarness();
  second.coordinator.acceptMessage(finish);
  second.coordinator.acceptLogin({ authResponse: { code: "oauth-code" } });
  assert.equal(second.results.at(-1)[0], "ready");
  assert.equal(second.results.filter(([type]) => type === "ready").length, 1);
});

test("maneja cancelación, error y ausencia del código sin completar el alta", () => {
  const cancelled = coordinatorHarness();
  cancelled.coordinator.acceptMessage({ event: "CANCEL", currentStep: "PHONE_NUMBER_SETUP" });
  assert.deepEqual(cancelled.results, [["cancel"]]);

  const failed = coordinatorHarness();
  failed.coordinator.acceptMessage({ event: "ERROR", errorMessage: "Meta rechazó el número" });
  assert.deepEqual(failed.results, [["error", "Meta rechazó el número"]]);

  const missingCode = coordinatorHarness();
  missingCode.coordinator.acceptMessage(finish);
  missingCode.coordinator.acceptLogin({});
  missingCode.timers.runNext();
  assert.equal(missingCode.results.some(([type]) => type === "ready"), false);
  assert.equal(missingCode.results.at(-1)[0], "error");
});

test("crea un callback convencional y abre FB.login sin una espera previa", () => {
  const responses = [];
  const callback = createFacebookLoginCallback({ acceptLogin: (value) => responses.push(value) });
  assert.equal(callback.constructor.name, "Function");

  let invocation = null;
  const FB = { login: (receivedCallback, options) => { invocation = { receivedCallback, options }; } };
  openEmbeddedSignup(
    FB,
    callback,
    { configId: "87654321", mode: "whatsapp_business_app_onboarding", sessionInfoVersion: "3" },
    { isActive: true }
  );
  assert.equal(invocation.receivedCallback, callback);
  assert.equal(invocation.options.response_type, "code");
  assert.equal(invocation.options.extras.featureType, "whatsapp_business_app_onboarding");
  invocation.receivedCallback({ authResponse: { code: "oauth-code" } });
  assert.equal(responses.length, 1);
});

test("rechaza abrir Embedded Signup cuando el navegador perdió la activación del clic", () => {
  let called = false;
  assert.throws(
    () => openEmbeddedSignup(
      { login: () => { called = true; } },
      () => {},
      { configId: "87654321" },
      { isActive: false }
    ),
    /perdió la activación del clic/
  );
  assert.equal(called, false);
});

test("detecta apertura, bloqueo y cancelación del supervisor del popup", () => {
  const listeners = new Map();
  const timers = fakeTimers();
  const events = [];
  const windowRef = {
    addEventListener(type, handler) { listeners.set(type, handler); },
    removeEventListener(type, handler) {
      if (listeners.get(type) === handler) listeners.delete(type);
    },
  };

  const opened = createPopupOpeningGuard({
    windowRef,
    onOpened: () => events.push("opened"),
    onBlocked: () => events.push("blocked"),
    setTimer: timers.setTimer,
    clearTimer: timers.clearTimer,
  });
  listeners.get("blur")();
  assert.deepEqual(events, ["opened"]);
  assert.equal(opened.isSettled(), true);
  assert.equal(listeners.has("blur"), false);

  const blocked = createPopupOpeningGuard({
    windowRef,
    onOpened: () => events.push("opened-again"),
    onBlocked: () => events.push("blocked"),
    setTimer: timers.setTimer,
    clearTimer: timers.clearTimer,
  });
  timers.runNext();
  assert.equal(blocked.isSettled(), true);
  assert.deepEqual(events, ["opened", "blocked"]);

  const cancelled = createPopupOpeningGuard({
    windowRef,
    onOpened: () => events.push("opened-after-cancel"),
    onBlocked: () => events.push("blocked-after-cancel"),
    setTimer: timers.setTimer,
    clearTimer: timers.clearTimer,
  });
  cancelled.cancel();
  timers.runNext();
  assert.deepEqual(events, ["opened", "blocked"]);
});

test("precarga e inicializa el SDK una sola vez antes de habilitar el flujo", async () => {
  const initCalls = [];
  const scriptListeners = {};
  const script = {
    addEventListener(type, handler) { scriptListeners[type] = handler; },
  };
  const windowRef = {};
  const documentRef = {
    getElementById: () => null,
    createElement: () => script,
    body: {
      appendChild() {
        windowRef.FB = {
          init: (options) => initCalls.push(options),
          login: () => {},
        };
        windowRef.fbAsyncInit();
      },
    },
  };
  const load = createFacebookSdkLoader({ windowRef, documentRef, timeoutMs: 100 });
  const first = await load({ appId: "12345678", version: "v27.0" });
  const second = await load({ appId: "12345678", version: "v27.0" });
  assert.equal(first, second);
  assert.equal(initCalls.length, 1);
  assert.equal(initCalls[0].appId, "12345678");
});
