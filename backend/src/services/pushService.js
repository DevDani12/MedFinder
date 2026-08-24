const { PrismaClient } = require("@prisma/client");
const { sendToDevice } = require("./fcm");

const prisma = new PrismaClient();

function normalizeNotification(notification) {
  const { title, body, data } = notification || {};
  return {
    title: String(title || "MedFinder"),
    body: String(body || ""),
    data: { ...(data || {}) },
  };
}

/**
 * Persist an in-app notification history row. Never throws.
 */
async function recordNotification({ userId, pharmacyId, role, title, body, type, data }) {
  try {
    const recipientRole = (role || "CUSTOMER").toUpperCase();
    const where =
      pharmacyId != null && recipientRole === "PHARMACY"
        ? { pharmacy_id: pharmacyId }
        : userId != null
          ? { user_id: userId }
          : null;
    if (!where) return null;

    return await prisma.notifications.create({
      data: {
        user_id: where.user_id ?? null,
        pharmacy_id: where.pharmacy_id ?? null,
        role: recipientRole,
        title,
        body,
        type: String(type || "GENERAL"),
        data: data ? JSON.parse(JSON.stringify(data)) : undefined,
      },
    });
  } catch (error) {
    console.error("[PushService] recordNotification failed:", error.message);
    return null;
  }
}

/**
 * Send FCM to a single device token. Deactivates invalid/expired tokens.
 * Never throws.
 */
async function sendNotificationToDevice(token, notification) {
  const { title, body, data } = normalizeNotification(notification);
  const result = await sendToDevice(token, {
    notification: { title, body },
    data: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, String(v)])),
  });
  if (!result.ok && result.unregistered) {
    try {
      await prisma.device_tokens.updateMany({
        where: { token, is_active: true },
        data: { is_active: false },
      });
      console.log("[PushService] Deactivated unregistered token:", token.slice(0, 24) + "…");
    } catch (error) {
      console.error("[PushService] Token deactivation failed:", error.message);
    }
  }
  return result;
}

/**
 * Send push + record history for a user (customer/admin row in `users`).
 */
async function sendNotificationToUser(userId, notification) {
  if (userId == null) return { ok: false, reason: "missing_user" };
  const { title, body, data } = normalizeNotification(notification);

  await recordNotification({ userId, role: "CUSTOMER", title, body, type: data.type, data });

  try {
    const tokens = await prisma.device_tokens.findMany({
      where: { user_id: userId, is_active: true },
      select: { token: true },
    });
    const results = await Promise.all(
      tokens.map((t) => sendNotificationToDevice(t.token, notification))
    );
    return { ok: results.some((r) => r.ok), results };
  } catch (error) {
    console.error("[PushService] sendNotificationToUser failed:", error.message);
    return { ok: false, reason: "database_error" };
  }
}

/**
 * Send push + record history for a pharmacy (row in `pharmacies`).
 */
async function sendNotificationToPharmacy(pharmacyId, notification) {
  if (pharmacyId == null) return { ok: false, reason: "missing_pharmacy" };
  const { title, body, data } = normalizeNotification(notification);

  await recordNotification({ pharmacyId, role: "PHARMACY", title, body, type: data.type, data });

  try {
    const tokens = await prisma.device_tokens.findMany({
      where: { pharmacy_id: pharmacyId, is_active: true },
      select: { token: true },
    });
    const results = await Promise.all(
      tokens.map((t) => sendNotificationToDevice(t.token, notification))
    );
    return { ok: results.some((r) => r.ok), results };
  } catch (error) {
    console.error("[PushService] sendNotificationToPharmacy failed:", error.message);
    return { ok: false, reason: "database_error" };
  }
}

/**
 * Send to every user in the `users` table with the given role
 * (e.g. "ADMIN", "CUSTOMER"). Recorded once per recipient.
 */
async function sendNotificationToRole(role, notification) {
  const normalizedRole = String(role).toUpperCase();
  const { title, body, data } = normalizeNotification(notification);

  try {
    const users = await prisma.users.findMany({
      where: { role: { equals: normalizedRole, mode: "insensitive" }, status: "ACTIVE" },
      select: { id: true },
    });
    const tokens = await prisma.device_tokens.findMany({
      where: { role: normalizedRole, is_active: true },
      select: { token: true },
    });

    await Promise.all(
      users.map((u) =>
        recordNotification({ userId: u.id, role: normalizedRole, title, body, type: data.type, data })
      )
    );
    const results = await Promise.all(
      tokens.map((t) => sendNotificationToDevice(t.token, notification))
    );
    return { ok: results.some((r) => r.ok), results, recipients: users.length };
  } catch (error) {
    console.error("[PushService] sendNotificationToRole failed:", error.message);
    return { ok: false, reason: "database_error" };
  }
}

/**
 * Send to multiple users in one call.
 */
async function sendNotificationToMultipleUsers(userIds, notification) {
  const unique = [...new Set((userIds || []).filter((id) => id != null))];
  const results = await Promise.all(
    unique.map((id) => sendNotificationToUser(id, notification))
  );
  return { ok: results.some((r) => r.ok), results };
}

module.exports = {
  recordNotification,
  sendNotificationToDevice,
  sendNotificationToUser,
  sendNotificationToPharmacy,
  sendNotificationToRole,
  sendNotificationToMultipleUsers,
};