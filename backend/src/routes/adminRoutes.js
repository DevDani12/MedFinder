const express = require("express");
const router = express.Router();
const {
  listPharmacies,
  approvePharmacy,
  listMedicines,
  addMedicine,
  listInventory,
  listReservations
} = require("../controllers/adminController");
const { authenticate, requireRole } = require("../middleware/auth");

router.get("/pharmacies", authenticate, requireRole("admin"), listPharmacies);
router.put("/pharmacies/:id/status", authenticate, requireRole("admin"), approvePharmacy);
router.get("/medicines", authenticate, requireRole("admin"), listMedicines);
router.post("/medicines", authenticate, requireRole("admin"), addMedicine);
router.get("/inventory", authenticate, requireRole("admin"), listInventory);
router.get("/reservations", authenticate, requireRole("admin"), listReservations);

module.exports = router;