const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");
const prisma = new PrismaClient();

async function main() {
  const hashedPassword = await bcrypt.hash("pharmacy123", 10);
  const adminPassword = await bcrypt.hash(process.env.ADMIN_PASSWORD || "admin123", 10);

  const adminEmail = process.env.ADMIN_EMAIL || "admin@medfinder.com";
  const existing = await prisma.users.findUnique({ where: { email: adminEmail } });
  if (!existing) {
    await prisma.users.create({
      data: {
        email: adminEmail,
        password: adminPassword,
        role: "admin"
      }
    });
    console.log("Admin user created ✅");
  } else {
    await prisma.users.update({
      where: { email: adminEmail },
      data: { password: adminPassword }
    });
    console.log("Admin password updated ✅");
  }

  const pharmacy1 = await prisma.pharmacies.create({
    data: {
      name: "Addis Pharmacy",
      address: "Bole Road",
      city: "Addis Ababa",
      state: "Addis Ababa",
      zip_code: "1000",
      phone: "0911000000",
      email: "addis@pharmacy.com",
      password: hashedPassword,
      latitude: 8.9806,
      longitude: 38.7578,
      opening_hours: "Mon-Sat 8:00-22:00, Sun 9:00-18:00"
    }
  });

  const pharmacy2 = await prisma.pharmacies.create({
    data: {
      name: "Bethel Pharmacy",
      address: "CMC Road",
      city: "Addis Ababa",
      state: "Addis Ababa",
      zip_code: "1001",
      phone: "0922000000",
      email: "bethel@pharmacy.com",
      password: hashedPassword,
      latitude: 9.0100,
      longitude: 38.7900,
      opening_hours: "Mon-Sun 7:00-23:00"
    }
  });

  const pharmacy3 = await prisma.pharmacies.create({
    data: {
      name: "St. Gabriel Pharmacy",
      address: "Mexico Square",
      city: "Addis Ababa",
      state: "Addis Ababa",
      zip_code: "1002",
      phone: "0933000000",
      email: "gabriel@pharmacy.com",
      password: hashedPassword,
      latitude: 9.0300,
      longitude: 38.7400,
      opening_hours: "Mon-Fri 8:00-20:00, Sat 9:00-18:00"
    }
  });

  const med1 = await prisma.medicines.create({
    data: {
      name: "Paracetamol",
      generic_name: "Acetaminophen",
      dosage: "500mg",
      category: "Pain Relief",
      manufacturer: "Ethiopian Pharma",
      description: "Used for pain and fever",
      requires_prescription: false
    }
  });

  const med2 = await prisma.medicines.create({
    data: {
      name: "Amoxil",
      generic_name: "Amoxicillin",
      dosage: "500mg",
      category: "Antibiotic",
      manufacturer: "Pharma Company",
      description: "Antibiotic medicine",
      requires_prescription: true
    }
  });

  const med3 = await prisma.medicines.create({
    data: {
      name: "Insulin",
      generic_name: "Insulin Glargine",
      dosage: "100 U/mL",
      category: "Diabetes",
      manufacturer: "BioPharma",
      description: "Long-acting insulin",
      requires_prescription: true
    }
  });

  await prisma.inventory.createMany({
    data: [
      { pharmacy_id: pharmacy1.id, medicine_id: med1.id, price: 35, stock_quantity: 120, expiry_date: new Date("2027-12-30") },
      { pharmacy_id: pharmacy1.id, medicine_id: med2.id, price: 55, stock_quantity: 80, expiry_date: new Date("2027-08-15") },
      { pharmacy_id: pharmacy1.id, medicine_id: med3.id, price: 420, stock_quantity: 15, expiry_date: new Date("2027-04-10") },
      { pharmacy_id: pharmacy2.id, medicine_id: med1.id, price: 32.50, stock_quantity: 300, expiry_date: new Date("2028-01-20") },
      { pharmacy_id: pharmacy2.id, medicine_id: med2.id, price: 62, stock_quantity: 5, expiry_date: new Date("2027-09-01") },
      { pharmacy_id: pharmacy3.id, medicine_id: med1.id, price: 38, stock_quantity: 10, expiry_date: new Date("2027-06-12") },
      { pharmacy_id: pharmacy3.id, medicine_id: med3.id, price: 395, stock_quantity: 20, expiry_date: new Date("2027-05-30") }
    ]
  });

  console.log("Seed completed successfully ✅");
}

main()
  .then(async () => { await prisma.$disconnect(); })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });