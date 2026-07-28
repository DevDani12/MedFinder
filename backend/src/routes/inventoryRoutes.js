const express = require("express");
const router = express.Router();
const { updateInventory, removeInventory } = require("../controllers/inventoryController");
const { authenticate } = require("../middleware/auth");

router.post("/update", authenticate, updateInventory);
router.delete("/:medicine_id", authenticate, removeInventory);

module.exports = router;
