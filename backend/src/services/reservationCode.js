const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 6;

function randomPart(length) {
  let out = "";
  for (let i = 0; i < length; i += 1) {
    out += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return out;
}

function buildCode(now = new Date()) {
  return `MED-${now.getFullYear()}-${randomPart(CODE_LENGTH)}`;
}

async function generateUniqueReservationCode(prismaClient = prisma) {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const code = buildCode();
    const existing = await prismaClient.reservations.findUnique({
      where: { reservation_code: code },
      select: { id: true },
    });
    if (!existing) {
      return code;
    }
  }
  throw new Error("Unable to generate a unique reservation code. Please try again.");
}

module.exports = { buildCode, generateUniqueReservationCode, CODE_ALPHABET, CODE_LENGTH };
