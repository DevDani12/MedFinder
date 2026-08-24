const express = require("express");
const router = express.Router();
const { authenticate } = require("../middleware/auth");
const {
  registerToken,
  removeToken,
  listNotifications,
  unreadCount,
  markRead,
  markAllRead,
} = require("../controllers/notificationController");

router.post("/register-token", authenticate, registerToken);
router.delete("/remove-token", authenticate, removeToken);
router.get("/", authenticate, listNotifications);
router.get("/unread", authenticate, unreadCount);
router.patch("/read-all", authenticate, markAllRead);
router.patch("/:id/read", authenticate, markRead);

module.exports = router;