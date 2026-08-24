const express = require("express");
const router = express.Router();
const {
  createPayment,
  getPayment,
  retryPayment,
  paymentWebhook,
  simulateWebhook,
} = require("../controllers/paymentController");
const rateLimit = require("../middleware/rateLimit");
const { authenticate, requireRole } = require("../middleware/auth");

router.post("/create", rateLimit({ windowMs: 60 * 1000, max: 20 }), createPayment);
router.post("/:id/retry", rateLimit({ windowMs: 60 * 1000, max: 10 }), retryPayment);
router.get("/:id", getPayment);
router.post("/webhook", rateLimit({ windowMs: 60 * 1000, max: 60 }), paymentWebhook);
router.post("/webhook/simulate", rateLimit({ windowMs: 60 * 1000, max: 20 }), authenticate, requireRole("admin"), simulateWebhook);

module.exports = router;
