const express = require("express");
const router = express.Router();
const { registerPharmacy, getMyInventory, getMyReservations, updateMyProfile, getMyProfile } = require("../controllers/pharmacyController");
const { authenticate } = require("../middleware/auth");

router.post("/register", registerPharmacy);
router.get("/my/inventory", authenticate, getMyInventory);
router.get("/my/reservations", authenticate, getMyReservations);
router.get("/my/profile", authenticate, getMyProfile);
router.put("/my/profile", authenticate, updateMyProfile);

module.exports = router;
