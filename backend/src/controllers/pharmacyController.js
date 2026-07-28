const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");
const prisma = new PrismaClient();

exports.getMyInventory = async (req, res) => {
  try {
    const pharmacyId = req.user.id;
    const inventory = await prisma.inventory.findMany({
      where: { pharmacy_id: pharmacyId },
      include: { medicines: true },
      orderBy: { id: "desc" }
    });
    res.json(inventory);
  } catch (error) {
    console.error("Get pharmacy inventory error:", error);
    res.status(500).json({ error: "ክምችት ማምጣት አልተቻለም" });
  }
};

exports.getMyReservations = async (req, res) => {
  try {
    const pharmacyId = req.user.id;
    const reservations = await prisma.reservations.findMany({
      where: { pharmacy_id: pharmacyId },
      include: { medicines: true },
      orderBy: { created_at: "desc" }
    });
    res.json(reservations);
  } catch (error) {
    console.error("Get pharmacy reservations error:", error);
    res.status(500).json({ error: "ቦታ ማስያዣ ማምጣት አልተቻለም" });
  }
};

exports.updateMyProfile = async (req, res) => {
  const pharmacyId = req.user.id;
  const { name, address, city, state, zip_code, phone, email, latitude, longitude, opening_hours } = req.body;

  try {
    const pharmacy = await prisma.pharmacies.update({
      where: { id: pharmacyId },
      data: {
        name: name !== undefined ? name : undefined,
        address: address !== undefined ? address : undefined,
        city: city !== undefined ? city : undefined,
        state: state !== undefined ? state : undefined,
        zip_code: zip_code !== undefined ? zip_code : undefined,
        phone: phone !== undefined ? phone : null,
        email: email !== undefined ? email : null,
        latitude: latitude !== undefined ? parseFloat(latitude) : null,
        longitude: longitude !== undefined ? parseFloat(longitude) : null,
        opening_hours: opening_hours !== undefined ? opening_hours : undefined
      }
    });

    res.json({ message: "ፕሮፋይሉ በተሳካ ሁኔታ ተዘምኗል!", data: pharmacy });
  } catch (error) {
    console.error("Update pharmacy profile error:", error);
    res.status(500).json({ error: "ፕሮፋይሉን ማዘመን አልተቻለም!" });
  }
};

exports.getMyProfile = async (req, res) => {
  try {
    const pharmacy = await prisma.pharmacies.findUnique({
      where: { id: req.user.id },
      select: { id: true, name: true, address: true, city: true, state: true, zip_code: true, phone: true, email: true, latitude: true, longitude: true, opening_hours: true, status: true }
    });
    if (!pharmacy) return res.status(404).json({ error: "ፋርማሲ አልተገኘም" });
    res.json(pharmacy);
  } catch (error) {
    console.error("Get pharmacy profile error:", error);
    res.status(500).json({ error: "ፕሮፋይሉን ማምጣት አልተቻለም!" });
  }
};

exports.registerPharmacy = async (req, res) => {
  const { name, address, city, state, zip_code, phone, email, latitude, longitude, opening_hours } = req.body;

  if (!name || !address || !city || !state || !zip_code) {
    return res.status(400).json({ error: "እባክዎ የተሟላ የፋርማሲ መረጃ ያስገቡ!" });
  }

  try {
    const hashedPassword = await bcrypt.hash("pharmacy123", 10);

    const pharmacy = await prisma.pharmacies.create({
      data: {
        name,
        address,
        city,
        state,
        zip_code,
        phone: phone || null,
        email: email || null,
        password: hashedPassword,
        latitude: latitude ? parseFloat(latitude) : null,
        longitude: longitude ? parseFloat(longitude) : null,
        opening_hours: opening_hours || null,
        status: "PENDING"
      }
    });

    res.status(201).json({ message: "የፋርማሲ ምዝገባዎ ተጠናቋል! አስተዳዳሪ ካጸደቀ በኋላ መጠቀም ይችላሉ።", data: pharmacy });

  } catch (error) {
    console.error("Pharmacy registration error:", error);
    res.status(500).json({ error: "የምዝገባ ሂደቱ አልተሳካም!" });
  }
};
