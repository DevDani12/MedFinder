const express = require("express");
const router = express.Router();
const multer = require("multer");
const crypto = require("crypto");
const path = require("path");
const fs = require("fs");
const {
  createReservation,
  getMyReservations,
  getReservation,
  cancelReservation,
  confirmReservation,
  preparingReservation,
  readyReservation,
  completeReservation,
  getPharmacyReservations,
  updateReservationStatus,
} = require("../controllers/reservationController");
const { authenticate } = require("../middleware/auth");

const UPLOAD_DIR = path.join(__dirname, "..", "..", "uploads");
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, UPLOAD_DIR),
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase().replace(/[^a-z0-9.]/g, "");
      cb(null, `rx-${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`);
    },
  }),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!/^image\/(jpeg|png|webp|gif)$/.test(file.mimetype)) {
      return cb(new Error("Only JPEG, PNG, WEBP or GIF images are allowed"));
    }
    cb(null, true);
  },
});

router.post("/upload", authenticate, (req, res) => {
  upload.single("prescription")(req, res, (err) => {
    if (err) {
      return res.status(400).json({ error: err.message === "Only JPEG, PNG, WEBP or GIF images are allowed" ? err.message : "ፋይሉ ከ2MB መብለጥ የለበትም!" });
    }
    if (!req.file) {
      return res.status(400).json({ error: "ፋይል አልተመረጠም!" });
    }
    res.json({ url: `/uploads/${req.file.filename}` });
  });
});

router.post("/", authenticate, createReservation);
router.get("/my", getMyReservations);
router.get("/my-account", authenticate, getMyReservations);
router.get("/pharmacy", authenticate, getPharmacyReservations);
router.get("/:id", getReservation);
router.patch("/:id/cancel", cancelReservation);
router.patch("/:id/confirm", authenticate, confirmReservation);
router.patch("/:id/preparing", authenticate, preparingReservation);
router.patch("/:id/ready", authenticate, readyReservation);
router.patch("/:id/complete", authenticate, completeReservation);
router.put("/:id/status", authenticate, updateReservationStatus);

module.exports = router;
