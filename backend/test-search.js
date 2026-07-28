require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function test() {
  const searchQuery = `
    SELECT
      p.id AS pharmacy_id,
      p.name AS pharmacy_name,
      p.phone AS phone_number,
      p.address,
      p.latitude,
      p.longitude,
      m.id AS medicine_id,
      m.name AS brand_name,
      m.generic_name,
      COALESCE(m.dosage, '') AS dosage,
      COALESCE(m.requires_prescription, false) AS is_controlled,
      i.stock_quantity AS quantity,
      i.price,
      i.expiry_date
    FROM inventory i
    JOIN pharmacies p ON i.pharmacy_id = p.id
    JOIN medicines m ON i.medicine_id = m.id
    WHERE (m.name ILIKE $1 OR m.generic_name ILIKE $1)
      AND i.stock_quantity > 0
    ORDER BY i.price ASC
  `;

  try {
    const { rows } = await prisma.$queryRawUnsafe(searchQuery, ['%Paracetamol%']);
    console.log('Results:', JSON.stringify(rows, null, 2));
  } catch (e) {
    console.log('Error:', e.message);
    console.log('Stack:', e.stack);
  } finally {
    await prisma.$disconnect();
  }
}
test();
