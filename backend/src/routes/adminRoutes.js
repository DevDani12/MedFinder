const express = require("express");
const router = express.Router();
const {
  listPharmacies,
  approvePharmacy,
  listMedicines,
  addMedicine,
  listInventory,
  listReservations,
  listUsers
} = require("../controllers/adminController");
const {
  listPayments,
  getPayment,
  approvePayment,
  rejectPayment,
} = require("../controllers/adminPaymentController");
const { authenticate, requireRole } = require("../middleware/auth");

router.get("/pharmacies", authenticate, requireRole("admin"), listPharmacies);
router.put("/pharmacies/:id/status", authenticate, requireRole("admin"), approvePharmacy);
router.get("/medicines", authenticate, requireRole("admin"), listMedicines);
router.post("/medicines", authenticate, requireRole("admin"), addMedicine);
router.get("/inventory", authenticate, requireRole("admin"), listInventory);
router.get("/reservations", authenticate, requireRole("admin"), listReservations);
router.get("/users", authenticate, requireRole("admin"), listUsers);
router.get("/payments", authenticate, requireRole("admin"), listPayments);
router.get("/payments/summary", authenticate, requireRole("admin"), listPayments);
router.get("/payments/:id", authenticate, requireRole("admin"), getPayment);
router.post("/payments/:id/approve", authenticate, requireRole("admin"), approvePayment);
router.post("/payments/:id/reject", authenticate, requireRole("admin"), rejectPayment);

module.exports = router;