const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function main() {
  await prisma.reservations.deleteMany();
  await prisma.inventory.deleteMany();
  await prisma.medicines.deleteMany();
  await prisma.pharmacies.deleteMany();
  console.log("All data cleared");
}

main()
  .then(async () => { await prisma.$disconnect(); })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
