const { Client } = require("pg");
const bcrypt = require("bcryptjs");
const client = new Client({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 5000,
  statement_timeout: 5000,
});
(async () => {
  try {
    await client.connect();
    const r = await client.query(
      "SELECT id, name, email, password FROM pharmacies WHERE LOWER(email) = 'gabriel@pharmacy.com'"
    );
    if (r.rows.length === 0) {
      console.log("NOT FOUND");
    } else {
      const p = r.rows[0];
      console.log("EMAIL:", p.email, "| has pw:", !!p.password);
      for (const candidate of ["pharmacy123", "gabriel123", "password123", "12345678", "admin123"]) {
        const ok = await bcrypt.compare(candidate, p.password);
        if (ok) console.log("MATCHES:", candidate);
      }
      console.log("checked common candidates");
    }
    const admin = await client.query("SELECT email FROM users WHERE role = 'admin'");
    console.log("ADMINS:", JSON.stringify(admin.rows));
  } catch (e) {
    console.error("ERR:", e.message);
  } finally {
    await client.end();
    process.exit(0);
  }
})();