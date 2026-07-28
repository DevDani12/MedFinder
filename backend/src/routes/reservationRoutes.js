const express = require("express");
const router = express.Router();
const { createReservation, updateReservationStatus } = require("../controllers/reservationController");
const { authenticate } = require("../middleware/auth");

router.post("/", createReservation);
router.put("/:id/status", authenticate, updateReservationStatus);

module.exports = router;
