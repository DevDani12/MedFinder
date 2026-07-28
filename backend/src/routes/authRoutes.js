const express = require("express");
const router = express.Router();
const { adminLogin, pharmacyLogin } = require("../controllers/authController");

router.post("/admin/login", adminLogin);
router.post("/pharmacy/login", pharmacyLogin);

module.exports = router;
