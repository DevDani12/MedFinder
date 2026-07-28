const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");
const { generateToken } = require("../middleware/auth");

const prisma = new PrismaClient();

exports.adminLogin = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "ኢሜይል እና የይለፍ ቃል ያስፈልጋል" });
    }

    const admin = await prisma.users.findUnique({ where: { email } });

    if (!admin || admin.role !== "admin") {
      return res.status(401).json({ error: "ልክ ያልሆነ ኢሜይል ወይም የይለፍ ቃል" });
    }

    const valid = await bcrypt.compare(password, admin.password);
    if (!valid) {
      return res.status(401).json({ error: "ልክ ያልሆነ ኢሜይል ወይም የይለፍ ቃል" });
    }

    const token = generateToken({ role: "admin", id: admin.id, email: admin.email });

    res.json({
      message: "በተሳካ ሁኔታ ገብተዋል",
      token,
      user: { role: "admin", email: admin.email }
    });
  } catch (error) {
    console.error("Admin login error:", error);
    res.status(500).json({ error: "የውስጥ አገልጋይ ስህተት ተከስቷል" });
  }
};

exports.pharmacyLogin = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "ኢሜይል እና የይለፍ ቃል ያስፈልጋል" });
    }

    const pharmacy = await prisma.pharmacies.findFirst({ where: { email } });

    if (!pharmacy) {
      return res.status(401).json({ error: "ልክ ያልሆነ ኢሜይል ወይም የይለፍ ቃል" });
    }

    if (!pharmacy.password) {
      return res.status(401).json({ error: "ልክ ያልሆነ ኢሜይል ወይም የይለፍ ቃል" });
    }

    const valid = await bcrypt.compare(password, pharmacy.password);
    if (!valid) {
      return res.status(401).json({ error: "ልክ ያልሆነ ኢሜይል ወይም የይለፍ ቃል" });
    }

    if (pharmacy.status !== "APPROVED") {
      return res.status(403).json({ error: "ፋርማሲዎ ገና አልጸደቀም። እባክዎ በኋላ ይሞክሩ" });
    }

    const token = generateToken({
      role: "pharmacy",
      id: pharmacy.id,
      email: pharmacy.email,
      name: pharmacy.name
    });

    res.json({
      message: "በተሳካ ሁኔታ ገብተዋል",
      token,
      user: {
        role: "pharmacy",
        id: pharmacy.id,
        email: pharmacy.email,
        name: pharmacy.name
      }
    });
  } catch (error) {
    console.error("Pharmacy login error:", error);
    res.status(500).json({ error: "የውስጥ አገልጋይ ስህተት ተከስቷል" });
  }
};
