const express = require("express");
const router = express.Router();
const { adminLogin, pharmacyLogin, registerCustomer, customerLogin, getMe, logout } = require("../controllers/authController");
const { authenticate } = require("../middleware/auth");
const rateLimit = require("../middleware/rateLimit");

router.post("/admin/login", rateLimit({ windowMs: 60 * 1000, max: 10 }), adminLogin);
router.post("/pharmacy/login", rateLimit({ windowMs: 60 * 1000, max: 10 }), pharmacyLogin);
router.post("/register", rateLimit({ windowMs: 60 * 1000, max: 10 }), registerCustomer);
router.post("/login", rateLimit({ windowMs: 60 * 1000, max: 10 }), customerLogin);
router.get("/me", authenticate, getMe);
router.post("/logout", authenticate, logout);

module.exports = router;
