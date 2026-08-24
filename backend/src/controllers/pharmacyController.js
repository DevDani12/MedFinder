const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");
const prisma = new PrismaClient();

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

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
      where: {
        pharmacy_id: pharmacyId,
        reservation_status: { notIn: ["PAYMENT_PENDING", "PAYMENT_REJECTED"] },
      },
      include: {
        medicines: true,
        payments: { orderBy: { created_at: "desc" }, take: 1 },
        users: {
          select: { id: true, username: true, full_name: true, email: true, phone: true, national_id: true, location: true },
        },
      },
      orderBy: { created_at: "desc" }
    });
    res.json(reservations);
  } catch (error) {
    console.error("Get pharmacy reservations error:", error);
    res.status(500).json({ error: "ቦታ ማስያዣ ማምጣት አልተቻለም" });
  }
};

exports.getSalesReport = async (req, res) => {
  try {
    const pharmacyId = req.user.id;
    const { from, to, groupBy } = req.query;
    const group = ["day", "week", "month", "year"].includes(groupBy) ? groupBy : "day";

    let startDate = new Date();
    startDate.setDate(startDate.getDate() - 29);
    startDate.setHours(0, 0, 0, 0);
    if (from && !isNaN(new Date(from))) startDate = new Date(from);

    let endDate = new Date();
    if (to && !isNaN(new Date(to))) endDate = new Date(to);
    endDate.setHours(23, 59, 59, 999);

    const sales = await prisma.reservations.findMany({
      where: {
        pharmacy_id: pharmacyId,
        reservation_status: "COMPLETED",
        created_at: { gte: startDate, lte: endDate },
      },
      include: { medicines: true },
      orderBy: { created_at: "desc" },
    });

    const totalRevenue = sales.reduce((s, r) => s + (r.total_amount || 0), 0);
    const totalOrders = sales.length;
    const totalUnits = sales.reduce((s, r) => s + (r.quantity || 0), 0);

    const weekStart = (d) => {
      const dt = new Date(d);
      const dow = (dt.getDay() + 6) % 7;
      dt.setDate(dt.getDate() - dow);
      dt.setHours(0, 0, 0, 0);
      return dt;
    };

    const pad2 = (n) => String(n).padStart(2, "0");
    const localDateKey = (dt) => `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;

    const bucketKey = (d) => {
      const dt = new Date(d);
      if (group === "day") return localDateKey(dt);
      if (group === "week") return localDateKey(weekStart(dt));
      if (group === "month") return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}`;
      return String(dt.getFullYear());
    };

    const bucketLabel = (key) => {
      if (group === "day" || group === "week") return key;
      if (group === "month") {
        const [y, m] = key.split("-").map(Number);
        return `${MONTHS[m - 1]} ${y}`;
      }
      return key;
    };

    const trendMap = new Map();
    const medMap = new Map();
    const payMap = new Map();

    for (const r of sales) {
      const key = bucketKey(r.created_at);
      const entry = trendMap.get(key) || { key, label: bucketLabel(key), revenue: 0, orders: 0, units: 0 };
      entry.revenue += r.total_amount || 0;
      entry.orders += 1;
      entry.units += r.quantity || 0;
      trendMap.set(key, entry);

      const medId = r.medicines ? r.medicines.id : r.medicine_id;
      const medEntry = medMap.get(medId) || {
        medicine_id: medId,
        name: r.medicines ? r.medicines.name : "—",
        dosage: r.medicines ? r.medicines.dosage : null,
        revenue: 0,
        units: 0,
        orders: 0,
      };
      medEntry.revenue += r.total_amount || 0;
      medEntry.units += r.quantity || 0;
      medEntry.orders += 1;
      medMap.set(medId, medEntry);

      const method = r.payment_method || "PAY_AT_PHARMACY";
      const payEntry = payMap.get(method) || { method, revenue: 0, orders: 0 };
      payEntry.revenue += r.total_amount || 0;
      payEntry.orders += 1;
      payMap.set(method, payEntry);
    }

    const trend = [];
    const pushBucket = (d) => {
      const key = bucketKey(d);
      trend.push(trendMap.get(key) || { key, label: bucketLabel(key), revenue: 0, orders: 0, units: 0 });
    };

    if (group === "day" || group === "week") {
      const step = group === "day" ? 1 : 7;
      for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + step)) {
        pushBucket(group === "week" ? weekStart(d) : d);
      }
    } else if (group === "month") {
      const cur = new Date(startDate);
      cur.setDate(1);
      cur.setHours(0, 0, 0, 0);
      while (cur <= endDate) {
        pushBucket(cur);
        cur.setMonth(cur.getMonth() + 1);
      }
    } else {
      for (let y = startDate.getFullYear(); y <= endDate.getFullYear(); y++) {
        pushBucket(new Date(y, 0, 1));
      }
    }

    res.json({
      range: { from: startDate.toISOString(), to: endDate.toISOString() },
      groupBy: group,
      summary: {
        totalRevenue,
        totalOrders,
        totalUnits,
        avgOrder: totalOrders ? totalRevenue / totalOrders : 0,
      },
      trend,
      byMedicine: [...medMap.values()].sort((a, b) => b.revenue - a.revenue),
      byMethod: [...payMap.values()].sort((a, b) => b.revenue - a.revenue),
      orders: sales.map((r) => ({
        date: r.created_at.toISOString(),
        code: r.reservation_code,
        medicine: r.medicines ? r.medicines.name : "—",
        dosage: r.medicines ? r.medicines.dosage : null,
        quantity: r.quantity,
        unit_price: r.unit_price,
        total: r.total_amount,
        payment_method: r.payment_method || "PAY_AT_PHARMACY",
      })),
    });
  } catch (error) {
    console.error("Sales report error:", error);
    res.status(500).json({ error: "የሽያጭ ሪፖርት ማምጣት አልተቻለም!" });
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

    try {
      const { notifyNewPharmacyRegistration } = require("../services/notification");
      notifyNewPharmacyRegistration(req.app?.get("io"), pharmacy);
    } catch (error) {
      console.error("Pharmacy registration notification error:", error);
    }
  } catch (error) {
    console.error("Pharmacy registration error:", error);
    res.status(500).json({ error: "የምዝገባ ሂደቱ አልተሳካም!" });
  }
};
