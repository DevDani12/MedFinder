const express = require("express");
const router = express.Router();
const { registerPharmacy, getMyInventory, getMyReservations, getSalesReport, updateMyProfile, getMyProfile } = require("../controllers/pharmacyController");
const { authenticate, requireRole } = require("../middleware/auth");

router.post("/register", registerPharmacy);
router.get("/my/inventory", authenticate, requireRole("pharmacy", "admin"), getMyInventory);
router.get("/my/reservations", authenticate, requireRole("pharmacy", "admin"), getMyReservations);
router.get("/my/sales", authenticate, requireRole("pharmacy", "admin"), getSalesReport);
router.get("/my/profile", authenticate, requireRole("pharmacy", "admin"), getMyProfile);
router.put("/my/profile", authenticate, requireRole("pharmacy", "admin"), updateMyProfile);

module.exports = router;
