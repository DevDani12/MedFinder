const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

exports.updateInventory = async (req, res) => {
  const pharmacy_id = req.user.id;
  const { medicine_id, quantity, price, expiry_date } = req.body;

  if (!medicine_id || quantity === undefined || !price) {
    return res.status(400).json({ error: "እባክዎ የተሟላ የክምችት መረጃ ያስገቡ!" });
  }

  try {
    const record = await prisma.inventory.upsert({
      where: {
        pharmacy_id_medicine_id: {
          pharmacy_id,
          medicine_id
        }
      },
      update: {
        stock_quantity: quantity,
        price,
        expiry_date: expiry_date ? new Date(expiry_date) : undefined
      },
      create: {
        pharmacy_id,
        medicine_id,
        stock_quantity: quantity,
        price,
        expiry_date: expiry_date ? new Date(expiry_date) : null
      }
    });

    const io = req.app?.get("io");
    if (io) {
      io.emit("inventory:updated", { pharmacy_id, medicine_id });
    }

    res.json({ message: "የፋርማሲው ክምችት በተሳካ ሁኔታ ተዘምኗል!", data: record });

  } catch (error) {
    console.error("Inventory update error:", error);
    res.status(500).json({ error: "የክምችት ማዘመኛ ስራው አልተሳካም!" });
  }
};

exports.removeInventory = async (req, res) => {
  const pharmacy_id = req.user.id;
  const { medicine_id } = req.params;

  try {
    await prisma.inventory.delete({
      where: {
        pharmacy_id_medicine_id: {
          pharmacy_id,
          medicine_id: parseInt(medicine_id)
        }
      }
    });

    const io = req.app?.get("io");
    if (io) {
      io.emit("inventory:deleted", { pharmacy_id, medicine_id: parseInt(medicine_id) });
    }

    res.json({ message: "መድኃኒቱ ከክምችት ተወግዷል!" });
  } catch (error) {
    console.error("Remove inventory error:", error);
    res.status(500).json({ error: "ማስወገድ አልተቻለም!" });
  }
};
