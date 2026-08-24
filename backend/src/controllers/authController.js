const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");
const { generateToken } = require("../middleware/auth");

const prisma = new PrismaClient();

const USERNAME_MIN = 3;
const USERNAME_MAX = 32;
const USERNAME_PATTERN = /^[A-Za-z0-9_.-]+$/;
const PASSWORD_MIN = 8;
const NAME_MIN = 2;
const NAME_MAX = 100;
const NATIONAL_ID_PATTERN = /^[A-Za-z0-9-]{16}$/;

function sanitizeUser(user) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    phone: user.phone,
    full_name: user.full_name,
    location: user.location,
    national_id: user.national_id,
    role: user.role,
    status: user.status,
    created_at: user.created_at,
  };
}

function validateUsername(username) {
  if (!username || !username.trim()) return "Username is required.";
  const u = username.trim();
  if (u.length < USERNAME_MIN) return `Username must be at least ${USERNAME_MIN} characters.`;
  if (u.length > USERNAME_MAX) return `Username must be at most ${USERNAME_MAX} characters.`;
  if (!USERNAME_PATTERN.test(u)) return "Username can only contain letters, numbers, dots, dashes and underscores.";
  return null;
}

function validatePassword(password) {
  if (!password) return "Password is required.";
  if (String(password).length < PASSWORD_MIN) return `Password must be at least ${PASSWORD_MIN} characters.`;
  return null;
}

function validateFullName(fullName) {
  if (!fullName || !fullName.trim()) return "Full name is required.";
  const n = fullName.trim();
  if (n.length < NAME_MIN) return "Full name is too short.";
  if (n.length > NAME_MAX) return "Full name is too long.";
  return null;
}

function validateLocation(location) {
  if (!location || !location.trim()) return "Location is required.";
  const l = location.trim();
  if (l.length < NAME_MIN) return "Location is too short.";
  if (l.length > NAME_MAX) return "Location is too long.";
  return null;
}

function validateNationalId(nationalId) {
  if (!nationalId || !nationalId.trim()) return "National ID is required.";
  if (!NATIONAL_ID_PATTERN.test(nationalId.trim())) return "National ID must be exactly 16 characters (letters, numbers and dashes).";
  return null;
}

exports.registerCustomer = async (req, res) => {
  try {
    const { username, password, full_name, location, national_id } = req.body || {};

    const usernameError = validateUsername(username);
    if (usernameError) return res.status(400).json({ error: usernameError });

    const passwordError = validatePassword(password);
    if (passwordError) return res.status(400).json({ error: passwordError });

    const fullNameError = validateFullName(full_name);
    if (fullNameError) return res.status(400).json({ error: fullNameError });

    const locationError = validateLocation(location);
    if (locationError) return res.status(400).json({ error: locationError });

    const nationalIdError = validateNationalId(national_id);
    if (nationalIdError) return res.status(400).json({ error: nationalIdError });

    const normalized = username.trim();
    const existing = await prisma.users.findFirst({
      where: { OR: [{ username: normalized }, { username: normalized.toLowerCase() }] },
    });
    if (existing) return res.status(400).json({ error: "Username already exists." });

    const existingNationalId = await prisma.users.findUnique({ where: { national_id: national_id.trim() } });
    if (existingNationalId) return res.status(400).json({ error: "National ID already registered." });

    const hashed = await bcrypt.hash(password, 10);

    const user = await prisma.users.create({
      data: {
        username: normalized,
        password: hashed,
        role: "CUSTOMER",
        status: "ACTIVE",
        full_name: full_name.trim(),
        location: location.trim(),
        national_id: national_id.trim(),
      },
    });

    res.status(201).json({
      message: "Account created successfully.",
      user: sanitizeUser(user),
    });

    try {
      const { notifyNewCustomerRegistration } = require("../services/notification");
      notifyNewCustomerRegistration(req.app?.get("io"), user);
    } catch (error) {
      console.error("Customer registration notification error:", error);
    }
  } catch (error) {
    console.error("Customer register error:", error);
    res.status(500).json({ error: "Internal server error." });
  }
};

exports.customerLogin = async (req, res) => {
  try {
    const { username, password } = req.body || {};

    if (!username || !password) {
      return res.status(400).json({ error: "Username and password are required." });
    }

    const normalized = username.trim();
    const user = await prisma.users.findFirst({
      where: { OR: [{ username: normalized }, { username: normalized.toLowerCase() }] },
    });

    if (!user || user.role !== "CUSTOMER") {
      return res.status(401).json({ error: "Invalid username or password." });
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      return res.status(401).json({ error: "Invalid username or password." });
    }

    if (user.status !== "ACTIVE") {
      return res.status(403).json({ error: "Your account is not active. Please contact support." });
    }

    const token = generateToken({ role: user.role, id: user.id, username: user.username });

    res.json({
      message: "Logged in successfully.",
      token,
      user: sanitizeUser(user),
    });
  } catch (error) {
    console.error("Customer login error:", error);
    res.status(500).json({ error: "Internal server error." });
  }
};

exports.getMe = async (req, res) => {
  try {
    const user = await prisma.users.findUnique({ where: { id: req.user.id } });
    if (!user) return res.status(401).json({ error: "Account not found." });
    res.json({ user: sanitizeUser(user) });
  } catch (error) {
    console.error("Get me error:", error);
    res.status(500).json({ error: "Internal server error." });
  }
};

exports.logout = (req, res) => {
  res.json({ message: "Logged out successfully." });
};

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
      user: { role: "admin", email: admin.email, id: admin.id }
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

    const pharmacy = await prisma.pharmacies.findFirst({
      where: { email: { equals: email, mode: "insensitive" } },
    });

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
