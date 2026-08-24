const prisma = require("../config/database");
const { cacheGet, cacheSet } = require("../services/cache");

exports.listAllMedicines = async (req, res) => {
  try {
    const medicines = await prisma.medicines.findMany({ orderBy: { name: "asc" } });
    res.json(medicines);
  } catch (error) {
    console.error("List medicines error:", error);
    res.status(500).json({ error: "መድኃኒቶችን ማምጣት አልተቻለም" });
  }
};

exports.searchMedicine = async (req, res) => {
  try {
    const { name, lat, lon, max_price, min_stock, prescription } = req.query;

    if (!name) {
      return res.status(400).json({ error: "እባክዎ የሚፈልጉትን መድኃኒት ስም ያስገቡ!" });
    }

    const cacheKey = `search:${name.toLowerCase()}:${lat || ""}:${lon || ""}:${max_price || ""}:${min_stock || ""}:${prescription || ""}`;
    const cached = await cacheGet(cacheKey);
    if (cached) {
      return res.json(cached);
    }

    const medicineWhere = {
      OR: [
        { name: { contains: name, mode: "insensitive" } },
        { generic_name: { contains: name, mode: "insensitive" } },
      ],
    };

    if (prescription === "false") {
      medicineWhere.requires_prescription = false;
    } else if (prescription === "true") {
      medicineWhere.requires_prescription = true;
    }

    const inventoryWhere = {
      stock_quantity: { gt: 0 },
      medicines: medicineWhere,
      pharmacies: {
        is_active: true,
      },
    };

    if (max_price) {
      inventoryWhere.price = { lte: parseFloat(max_price) };
    }

    if (min_stock) {
      inventoryWhere.stock_quantity = {
        ...inventoryWhere.stock_quantity,
        gte: parseInt(min_stock),
      };
    }

    const inventoryItems = await prisma.inventory.findMany({
      where: inventoryWhere,
      include: {
        pharmacies: {
          select: {
            id: true,
            name: true,
            phone: true,
            address: true,
            latitude: true,
            longitude: true,
            opening_hours: true,
          },
        },
        medicines: {
          select: {
            id: true,
            name: true,
            generic_name: true,
            dosage: true,
            requires_prescription: true,
          },
        },
      },
      orderBy: { price: "asc" },
    });

    const rows = inventoryItems
      .filter((item) => item.stock_quantity - (item.reserved_quantity || 0) > 0)
      .map((item) => ({
      pharmacy_id: item.pharmacies.id,
      pharmacy_name: item.pharmacies.name,
      phone_number: item.pharmacies.phone,
      address: item.pharmacies.address,
      latitude: item.pharmacies.latitude,
      longitude: item.pharmacies.longitude,
      opening_hours: item.pharmacies.opening_hours,
      medicine_id: item.medicines.id,
      brand_name: item.medicines.name,
      generic_name: item.medicines.generic_name,
      dosage: item.medicines.dosage || "",
      is_controlled: item.medicines.requires_prescription ?? false,
      quantity: item.stock_quantity - (item.reserved_quantity || 0),
      price: item.price,
    }));

    let result;
    if (lat && lon) {
      const userLat = parseFloat(lat);
      const userLon = parseFloat(lon);

      const withDistance = rows
        .filter((row) => row.latitude != null && row.longitude != null)
        .map((row) => {
          const pLat = parseFloat(row.latitude);
          const pLon = parseFloat(row.longitude);

          const R = 6371;
          const dLat = ((pLat - userLat) * Math.PI) / 180;
          const dLon = ((pLon - userLon) * Math.PI) / 180;
          const a =
            Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos((userLat * Math.PI) / 180) *
              Math.cos((pLat * Math.PI) / 180) *
              Math.sin(dLon / 2) *
              Math.sin(dLon / 2);
          const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
          const distance = R * c;

          return {
            ...row,
            distance: parseFloat(distance.toFixed(2)),
            latitude: pLat,
            longitude: pLon,
          };
        });

      withDistance.sort((a, b) => a.distance - b.distance);
      result = withDistance;
    } else {
      result = rows.map((row) => ({ ...row, distance: null }));
    }

    await cacheSet(cacheKey, result, 300);
    res.json(result);
  } catch (error) {
    console.error("Search error:", error);
    res.status(500).json({ error: "የውስጥ አገልጋይ ስህተት ተከስቷል!" });
  }
};