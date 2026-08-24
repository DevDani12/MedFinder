const admin = require("firebase-admin");

let app = null;
let initialized = false;

function isConfigured() {
  return Boolean(
    process.env.FIREBASE_PROJECT_ID &&
    process.env.FIREBASE_CLIENT_EMAIL &&
    process.env.FIREBASE_PRIVATE_KEY
  );
}

function getApp() {
  if (initialized) return app;
  initialized = true;

  if (!isConfigured()) {
    console.warn(
      "[FCM] Firebase credentials missing (FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY). " +
        "Push notifications disabled — set them in backend/.env to enable."
    );
    return null;
  }

  try {
    app = admin.initializeApp({
      credential: admin.credential.cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: (process.env.FIREBASE_PRIVATE_KEY || "").replace(/\\n/g, "\n"),
      }),
    });
    console.log("[FCM] Firebase Admin initialized.");
  } catch (error) {
    console.error("[FCM] Firebase initialization failed:", error.message);
    app = null;
  }
  return app;
}

function getMessaging() {
  const firebaseApp = getApp();
  if (!firebaseApp) return null;
  try {
    return firebaseApp.messaging();
  } catch (error) {
    console.error("[FCM] messaging() unavailable:", error.message);
    return null;
  }
}

/**
 * Send an FCM message to a single device token.
 * Resolves `{ ok: true }` or `{ ok: false, reason, unregistered }`.
 * Never throws.
 */
async function sendToDevice(token, message) {
  const messaging = getMessaging();
  if (!messaging) return { ok: false, reason: "fcm_not_configured", unregistered: false };

  try {
    const messageId = await messaging.send({ token, ...message });
    return { ok: true, messageId };
  } catch (error) {
    const code = error && error.code;
    const unregistered = [
      "messaging/registration-token-not-registered",
      "messaging/invalid-registration-token",
      "messaging/registration-token-expired",
    ].includes(code);
    console.error(`[FCM] Send failed (${code || error.message}):`, token.slice(0, 24) + "…");
    return { ok: false, reason: code || error.message, unregistered };
  }
}

module.exports = { getApp, getMessaging, sendToDevice, isConfigured };