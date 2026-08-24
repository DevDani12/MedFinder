const jwt = require("jsonwebtoken");

if (process.env.NODE_ENV === "production" && !process.env.JWT_SECRET) {
  throw new Error("JWT_SECRET must be set when NODE_ENV=production");
}
const JWT_SECRET = process.env.JWT_SECRET || "medfinder-secret-key";
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "24h";

function generateToken(payload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

function verifyToken(token) {
  return jwt.verify(token, JWT_SECRET);
}

function authenticate(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({ error: "መግቢያ ያስፈልጋል" });
  }

  try {
    const token = header.split(" ")[1];
    req.user = verifyToken(token);
    next();
  } catch {
    return res.status(401).json({ error: "ልክ ያልሆነ ወይም ያለፈበት ቶከን" });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: "መግቢያ ያስፈልጋል" });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: "ይህን ተግባር ለማከናወን ፈቃድ የለዎትም" });
    }
    next();
  };
}

module.exports = { generateToken, verifyToken, authenticate, requireRole };