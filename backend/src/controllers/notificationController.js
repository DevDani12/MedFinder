const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

const FCM_TOKEN_MIN_LENGTH = 50;
const ALLOWED_DEVICE_TYPES = ["android", "ios", "web", "flutter", null];

function resolveRecipient(req) {
  const role = String(req.user?.role || "").toUpperCase();
  if (role === "PHARMACY") {
    return { role: "PHARMACY", pharmacy_id: req.user.id, user_id: null };
  }
  return { role: role || "CUSTOMER", user_id: req.user.id, pharmacy_id: null };
}

function validateToken(token) {
  if (!token || typeof token !== "string") {
    return "Device token is required.";
  }
  const trimmed = token.trim();
  if (trimmed.length < FCM_TOKEN_MIN_LENGTH) {
    return "Invalid device token.";
  }
  if (!/^[A-Za-z0-9_:./\-]+$/.test(trimmed)) {
    return "Invalid device token format.";
  }
  return null;
}

exports.registerToken = async (req, res) => {
  const { token, deviceType } = req.body || {};
  const validationError = validateToken(token);
  if (validationError) return res.status(400).json({ error: validationError });

  const deviceTypeError =
    deviceType && !ALLOWED_DEVICE_TYPES.includes(String(deviceType).toLowerCase())
      ? "Unsupported device type."
      : null;
  if (deviceTypeError) return res.status(400).json({ error: deviceTypeError });

  const recipient = resolveRecipient(req);

  try {
    const existing = await prisma.device_tokens.findUnique({ where: { token: token.trim() } });

    if (existing) {
      if (
        existing.user_id !== recipient.user_id ||
        existing.pharmacy_id !== recipient.pharmacy_id
      ) {
        return res.status(403).json({ error: "This token is registered to another account." });
      }
      await prisma.device_tokens.update({
        where: { id: existing.id },
        data: {
          is_active: true,
          device_type: deviceType ? String(deviceType).toLowerCase() : existing.device_type,
          updated_at: new Date(),
        },
      });
      return res.json({ message: "Device token updated.", data: { registered: true } });
    }

    const data = {
      token: token.trim(),
      role: recipient.role,
      user_id: recipient.user_id,
      pharmacy_id: recipient.pharmacy_id,
      device_type: deviceType ? String(deviceType).toLowerCase() : null,
      is_active: true,
    };

    if (recipient.user_id != null) {
      await prisma.users.findUniqueOrThrow({ where: { id: recipient.user_id } });
    } else if (recipient.pharmacy_id != null) {
      await prisma.pharmacies.findUniqueOrThrow({ where: { id: recipient.pharmacy_id } });
    }

    const created = await prisma.device_tokens.create({ data });
    res.status(201).json({ message: "Device token registered.", data: created });
  } catch (error) {
    console.error("Register token error:", error);
    if (error.code === "P2025") {
      return res.status(404).json({ error: "Account not found." });
    }
    res.status(500).json({ error: "Failed to register device token." });
  }
};

exports.removeToken = async (req, res) => {
  const { token } = req.body || {};
  if (!token || typeof token !== "string") {
    return res.status(400).json({ error: "Device token is required." });
  }

  const recipient = resolveRecipient(req);

  try {
    const existing = await prisma.device_tokens.findUnique({ where: { token: token.trim() } });
    if (!existing) {
      return res.status(404).json({ error: "Device token not found." });
    }
    if (
      existing.user_id !== recipient.user_id ||
      existing.pharmacy_id !== recipient.pharmacy_id
    ) {
      return res.status(403).json({ error: "This token belongs to another account." });
    }

    await prisma.device_tokens.update({
      where: { id: existing.id },
      data: { is_active: false, updated_at: new Date() },
    });
    res.json({ message: "Device token removed." });
  } catch (error) {
    console.error("Remove token error:", error);
    res.status(500).json({ error: "Failed to remove device token." });
  }
};

exports.listNotifications = async (req, res) => {
  const recipient = resolveRecipient(req);
  const limit = Math.min(parseInt(req.query.limit) || 50, 100);
  const unreadOnly = req.query.unread === "true" || req.query.unread === "1";

  try {
    const where = {
      ...(recipient.user_id != null ? { user_id: recipient.user_id } : {}),
      ...(recipient.pharmacy_id != null ? { pharmacy_id: recipient.pharmacy_id } : {}),
      ...(unreadOnly ? { is_read: false } : {}),
    };

    const [notifications, unreadCount] = await Promise.all([
      prisma.notifications.findMany({ where, orderBy: { created_at: "desc" }, take: limit }),
      prisma.notifications.count({ where: { ...where, is_read: false } }),
    ]);

    res.json({ notifications, unreadCount });
  } catch (error) {
    console.error("List notifications error:", error);
    res.status(500).json({ error: "Failed to load notifications." });
  }
};

exports.unreadCount = async (req, res) => {
  const recipient = resolveRecipient(req);

  try {
    const where = {
      is_read: false,
      ...(recipient.user_id != null ? { user_id: recipient.user_id } : {}),
      ...(recipient.pharmacy_id != null ? { pharmacy_id: recipient.pharmacy_id } : {}),
    };
    const count = await prisma.notifications.count({ where });
    res.json({ count });
  } catch (error) {
    console.error("Unread count error:", error);
    res.status(500).json({ error: "Failed to load unread count." });
  }
};

exports.markRead = async (req, res) => {
  const id = parseInt(req.params.id);
  const recipient = resolveRecipient(req);

  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid notification id." });

  try {
    const result = await prisma.notifications.updateMany({
      where: {
        id,
        ...(recipient.user_id != null ? { user_id: recipient.user_id } : {}),
        ...(recipient.pharmacy_id != null ? { pharmacy_id: recipient.pharmacy_id } : {}),
      },
      data: { is_read: true },
    });
    if (result.count === 0) {
      return res.status(404).json({ error: "Notification not found." });
    }
    res.json({ message: "Notification marked as read." });
  } catch (error) {
    console.error("Mark read error:", error);
    res.status(500).json({ error: "Failed to update notification." });
  }
};

exports.markAllRead = async (req, res) => {
  const recipient = resolveRecipient(req);

  try {
    await prisma.notifications.updateMany({
      where: {
        is_read: false,
        ...(recipient.user_id != null ? { user_id: recipient.user_id } : {}),
        ...(recipient.pharmacy_id != null ? { pharmacy_id: recipient.pharmacy_id } : {}),
      },
      data: { is_read: true },
    });
    res.json({ message: "All notifications marked as read." });
  } catch (error) {
    console.error("Mark all read error:", error);
    res.status(500).json({ error: "Failed to update notifications." });
  }
};