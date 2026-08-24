const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

exports.listPharmacies = async (req, res) => {
  try {
    const pharmacies = await prisma.pharmacies.findMany({
      orderBy: { created_at: "desc" }
    });
    res.json(pharmacies);
  } catch (error) {
    console.error("Admin list pharmacies error:", error);
    res.status(500).json({ error: "የውስጥ አገልጋይ ስህተት ተከስቷል!" });
  }
};

exports.approvePharmacy = async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  if (!["APPROVED", "REJECTED"].includes(status)) {
    return res.status(400).json({ error: "ልክ ያልሆነ ሁኔታ!" });
  }

  try {
    const pharmacy = await prisma.pharmacies.update({
      where: { id: parseInt(id) },
      data: { status }
    });
    res.json({ message: `ፋርማሲው ${status === "APPROVED" ? "ጸድቋል" : "ውድቅ ሆኗል"}`, data: pharmacy });
  } catch (error) {
    console.error("Approve pharmacy error:", error);
    res.status(500).json({ error: "ማሻሻያው አልተሳካም!" });
  }
};

exports.listMedicines = async (req, res) => {
  try {
    const medicines = await prisma.medicines.findMany({ orderBy: { id: "asc" } });
    res.json(medicines);
  } catch (error) {
    console.error("Admin list medicines error:", error);
    res.status(500).json({ error: "የውስጥ አገልጋይ ስህተት ተከስቷል!" });
  }
};

exports.addMedicine = async (req, res) => {
  const { name, generic_name, dosage, category, manufacturer, description, requires_prescription } = req.body;

  if (!name) {
    return res.status(400).json({ error: "የመድኃኒት ስም ያስፈልጋል!" });
  }

  try {
    const medicine = await prisma.medicines.create({
      data: {
        name,
        generic_name: generic_name || null,
        dosage: dosage || null,
        category: category || null,
        manufacturer: manufacturer || null,
        description: description || null,
        requires_prescription: requires_prescription || false
      }
    });
    res.status(201).json({ message: "መድኃኒቱ ተጨምሯል!", data: medicine });
  } catch (error) {
    console.error("Add medicine error:", error);
    res.status(500).json({ error: "መድኃኒቱን ማከል አልተቻለም!" });
  }
};

exports.listInventory = async (req, res) => {
  try {
    const inventory = await prisma.inventory.findMany({
      include: {
        medicines: true,
        pharmacies: true
      },
      orderBy: { id: "desc" }
    });
    res.json(inventory);
  } catch (error) {
    console.error("Admin list inventory error:", error);
    res.status(500).json({ error: "የውስጥ አገልጋይ ስህተት ተከስቷል!" });
  }
};

exports.listReservations = async (req, res) => {
  try {
    const reservations = await prisma.reservations.findMany({
      include: {
        pharmacies: true,
        medicines: true,
        users: {
          select: { id: true, username: true, full_name: true, email: true, phone: true, national_id: true, location: true },
        },
      },
      orderBy: { created_at: "desc" }
    });
    res.json(reservations);
  } catch (error) {
    console.error("Admin list reservations error:", error);
    res.status(500).json({ error: "የውስጥ አገልጋይ ስህተት ተከስቷል!" });
  }
};

exports.listUsers = async (req, res) => {
  try {
    const users = await prisma.users.findMany({
      where: { role: "CUSTOMER" },
      select: {
        id: true,
        username: true,
        email: true,
        password: true,
        phone: true,
        full_name: true,
        location: true,
        national_id: true,
        role: true,
        status: true,
        created_at: true,
        _count: { select: { reservations: true } },
      },
      orderBy: { created_at: "desc" }
    });
    res.json(users);
  } catch (error) {
    console.error("Admin list users error:", error);
    res.status(500).json({ error: "የውስጥ አገልጋይ ስህተት ተከስቷል!" });
  }
};
