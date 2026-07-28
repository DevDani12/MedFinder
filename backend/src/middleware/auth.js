const jwt = require("jsonwebtoken");

const JWT_SECRET = process.env.JWT_SECRET || "medfinder-secret-key";

function generateToken(payload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: "24h" });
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