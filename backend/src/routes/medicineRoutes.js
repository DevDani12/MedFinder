const express = require("express");
const router = express.Router();
const { searchMedicine, listAllMedicines } = require("../controllers/medicineController");

router.get("/", listAllMedicines);
router.get("/search", searchMedicine);

module.exports = router;
