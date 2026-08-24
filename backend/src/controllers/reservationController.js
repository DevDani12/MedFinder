const prisma = require("../config/database");
const { generateUniqueReservationCode } = require("../services/reservationCode");
const { computeExpiresAt, ACTIVE_RESERVATION_STATUSES } = require("../services/expirySweeper");
const { PAYMENT_METHODS, getProviderForMethod } = require("../services/paymentProvider");
const {
  notifyReservationCreated,
  notifyReservationStatusChanged,
  notifyPaymentUpdated,
  notifyLowStock,
} = require("../services/notification");

const LOW_STOCK_THRESHOLD = parseInt(process.env.LOW_STOCK_THRESHOLD) || 5;

async function checkLowStock(pharmacyId, medicineId) {
  try {
    const item = await prisma.inventory.findUnique({
      where: { pharmacy_id_medicine_id: { pharmacy_id: pharmacyId, medicine_id: medicineId } },
      include: { medicines: { select: { name: true } } },
    });
    if (!item) return;
    const available = item.stock_quantity - item.reserved_quantity;
    if (available <= LOW_STOCK_THRESHOLD) {
      notifyLowStock(null, pharmacyId, item.medicines?.name || "Medicine");
    }
  } catch (error) {
    console.error("Low stock check error:", error.message);
  }
}

const RESERVATION_STATUSES = [
  "PENDING",
  "PAYMENT_PENDING",
  "PAYMENT_REJECTED",
  "CONFIRMED",
  "PREPARING",
  "READY_FOR_PICKUP",
  "COMPLETED",
  "CANCELLED",
  "EXPIRED",
];

const LEGACY_STATUS_MAP = {
  PENDING: "PENDING",
  PAYMENT_PENDING: "PENDING",
  PAYMENT_REJECTED: "REJECTED",
  CONFIRMED: "APPROVED",
  PREPARING: "APPROVED",
  READY_FOR_PICKUP: "APPROVED",
  COMPLETED: "APPROVED",
  CANCELLED: "REJECTED",
  EXPIRED: "REJECTED",
};

const MAX_CUSTOMER_MESSAGE_LENGTH = 500;

function sanitizeMessage(value) {
  if (value === undefined || value === null) return null;
  let text = String(value).trim();
  if (text.length === 0) return null;
  if (text.length > MAX_CUSTOMER_MESSAGE_LENGTH) {
    throw Object.assign(new Error(`መልዕክት ከ${MAX_CUSTOMER_MESSAGE_LENGTH} ቁምፊ መብለጥ የለበትም!`), { statusCode: 400 });
  }
  text = text.replace(/[<>]/g, (ch) => (ch === "<" ? "&lt;" : "&gt;"));
  text = text.replace(/&(?!lt;|gt;|amp;)/g, "&amp;");
  text = text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
  return text;
}

function serializeReservation(r) {
  const payment = Array.isArray(r.payments) ? r.payments[0] : null;
  return {
    id: r.id,
    reservation_code: r.reservation_code,
    user_id: r.user_id,
    pharmacy_id: r.pharmacy_id,
    medicine_id: r.medicine_id,
    quantity: r.quantity,
    patient_phone: r.patient_phone,
    prescription_url: r.prescription_url,
    unit_price: r.unit_price,
    total_amount: r.total_amount,
    payment_method: r.payment_method,
    payment_status: r.payment_status,
    status: r.status,
    reservation_status: r.reservation_status,
    customer_message: r.customer_message,
    expires_at: r.expires_at,
    created_at: r.created_at,
    updated_at: r.updated_at,
    pharmacy: r.pharmacies
      ? {
          id: r.pharmacies.id,
          name: r.pharmacies.name,
          address: r.pharmacies.address,
          city: r.pharmacies.city,
          phone: r.pharmacies.phone,
          latitude: r.pharmacies.latitude,
          longitude: r.pharmacies.longitude,
          opening_hours: r.pharmacies.opening_hours,
        }
      : null,
    medicine: r.medicines
      ? {
          id: r.medicines.id,
          name: r.medicines.name,
          generic_name: r.medicines.generic_name,
          dosage: r.medicines.dosage,
        }
      : null,
    payment: payment
      ? {
          id: payment.id,
          provider: payment.provider,
          provider_reference: payment.provider_reference,
          provider_status: payment.provider_status,
          status: payment.status,
          rejection_reason: payment.rejection_reason,
          approved_by: payment.approved_by,
          approved_at: payment.approved_at,
          rejected_by: payment.rejected_by,
          rejected_at: payment.rejected_at,
        }
      : null,
  };
}

function reservationInclude() {
  return {
    pharmacies: true,
    medicines: true,
    payments: { orderBy: { created_at: "desc" }, take: 1 },
    users: {
      select: { id: true, username: true, full_name: true, email: true, phone: true, national_id: true, location: true },
    },
  };
}

async function getUserContext(req) {
  const isPharmacyOrAdmin = req.user && ["pharmacy", "admin"].includes(req.user.role);
  return { isPharmacyOrAdmin, role: req.user?.role, userId: req.user?.id };
}

async function findOwnedReservation(req, id) {
  const ctx = await getUserContext(req);
  const reservation = await prisma.reservations.findUnique({
    where: { id: parseInt(id) },
    include: reservationInclude(),
  });
  if (!reservation) return null;
  if (ctx.isPharmacyOrAdmin) return reservation;
  if (req.user && req.user.id && reservation.user_id === req.user.id) return reservation;
  const phone = (req.query.phone || req.body.phone || "").toString();
  const code = (req.query.code || req.body.code || "").toString();
  const ownsByPhone =
    phone &&
    reservation.patient_phone === phone &&
    code &&
    reservation.reservation_code === code;
  if (ownsByPhone) return reservation;
  return null;
}

async function expireIfDue(reservation) {
  if (
    ACTIVE_RESERVATION_STATUSES.includes(reservation.reservation_status) &&
    new Date(reservation.expires_at) < new Date()
  ) {
    const expired = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`
        UPDATE inventory
        SET reserved_quantity = GREATEST(reserved_quantity - ${reservation.quantity}, 0)
        WHERE pharmacy_id = ${reservation.pharmacy_id}
          AND medicine_id = ${reservation.medicine_id}
      `;
      await tx.payments.updateMany({
        where: { reservation_id: reservation.id, status: { in: ["PENDING", "PROCESSING"] } },
        data: { status: "CANCELLED" },
      });
      return tx.reservations.update({
        where: { id: reservation.id },
        data: { reservation_status: "EXPIRED", status: "REJECTED", payment_status: "CANCELLED" },
        include: reservationInclude(),
      });
    });
    return { reservation: expired, expired: true };
  }
  return { reservation, expired: false };
}

const createReservation = async (req, res) => {
  if (!req.user || !req.user.id) {
    return res.status(401).json({ error: "መግቢያ ያስፈልጋል! መድኃኒት ለማቆየት እባክዎ ይግቡ" });
  }

  const { pharmacy_id, medicine_id, quantity, patient_phone, prescription_url, payment_method } = req.body;

  if (!pharmacy_id || !medicine_id || !patient_phone) {
    return res.status(400).json({ error: "እባክዎ የተሟላ መረጃ ያስገቡ!" });
  }

  const qty = parseInt(quantity);
  if (!Number.isInteger(qty) || qty <= 0) {
    return res.status(400).json({ error: "የመድኃኒት ብዛት ከ0 የበለጠ ቁጥር መሆን አለበት!" });
  }

  const method = payment_method || "PAY_AT_PHARMACY";
  if (!PAYMENT_METHODS[method]) {
    return res.status(400).json({ error: "ልክ ያልሆነ የክፍያ ዘዴ ተመርጧል!" });
  }

  if (!/^\+?[\d\s-]{7,15}$/.test(patient_phone)) {
    return res.status(400).json({ error: "ልክ ያልሆነ የስልክ ቁጥር አስገብተዋል!" });
  }

  let customerMessage = null;
  try {
    customerMessage = sanitizeMessage(req.body.customer_message);
  } catch (error) {
    return res.status(error.statusCode || 400).json({ error: error.message });
  }

  try {
    const pharmacy = await prisma.pharmacies.findUnique({ where: { id: parseInt(pharmacy_id) } });
    if (!pharmacy) {
      return res.status(404).json({ error: "ፋርማሲው አልተገኘም!" });
    }
    if (!pharmacy.is_active || pharmacy.status !== "APPROVED") {
      return res.status(403).json({ error: "ፋርማሲው አሁን አገልግሎት መስጠት አይችልም!" });
    }

    const medicine = await prisma.medicines.findUnique({ where: { id: parseInt(medicine_id) } });
    if (!medicine) {
      return res.status(404).json({ error: "መድኃኒቱ አልተገኘም!" });
    }

    const prescription = (prescription_url || "").trim();
    if (
      medicine.is_controlled &&
      !/^(?:\/uploads\/[\w.\-]+|https?:\/\/[^\s]+)$/i.test(prescription)
    ) {
      return res.status(400).json({ error: "ለዚህ መድኃኒት የሐኪም ማዘዣ (prescription) መጫን ያስፈልጋል!" });
    }

    const result = await prisma.$transaction(async (tx) => {
      const reservedRows = await tx.$queryRaw`
        UPDATE inventory
        SET reserved_quantity = reserved_quantity + ${qty}
        WHERE pharmacy_id = ${parseInt(pharmacy_id)}
          AND medicine_id = ${parseInt(medicine_id)}
          AND stock_quantity - reserved_quantity >= ${qty}
        RETURNING id, price
      `;

      if (!reservedRows || reservedRows.length === 0) {
        throw Object.assign(new Error("ይቅርታ፣ የጠየቁት መድኃኒት በቂ ክምችት የለውም!"), { statusCode: 400 });
      }

      const unitPrice = reservedRows[0].price;
      const reservationCode = await generateUniqueReservationCode(tx);

      const requiresOnlinePayment = PAYMENT_METHODS[method].requiresOnlinePayment;

      const reservation = await tx.reservations.create({
        data: {
          reservation_code: reservationCode,
          user_id: req.user.id,
          pharmacy_id: parseInt(pharmacy_id),
          medicine_id: parseInt(medicine_id),
          quantity: qty,
          patient_phone: String(patient_phone).trim(),
          prescription_url: prescription || null,
          unit_price: unitPrice,
          total_amount: unitPrice * qty,
          payment_method: method,
          payment_status: "PENDING",
          reservation_status: requiresOnlinePayment ? "PAYMENT_PENDING" : "PENDING",
          status: "PENDING",
          customer_message: customerMessage,
          expires_at: computeExpiresAt(),
        },
      });

      const paymentData = {
        reservation_id: reservation.id,
        patient_phone: String(patient_phone).trim(),
        amount: unitPrice * qty,
        method,
        idempotency_key: `res-${reservationCode}`,
        status: "PENDING",
      };

      if (PAYMENT_METHODS[method].requiresOnlinePayment) {
        const provider = getProviderForMethod(method);
        const created = await provider.createPayment({
          amount: unitPrice * qty,
          phone: String(patient_phone).trim(),
          idempotencyKey: paymentData.idempotency_key,
        });
        paymentData.provider = created.provider;
        paymentData.provider_reference = created.providerReference;
        paymentData.provider_status = created.providerStatus;
        paymentData.status = created.status;
      }

      await tx.payments.create({ data: paymentData });

      return tx.reservations.findUnique({
        where: { id: reservation.id },
        include: reservationInclude(),
      });
    });

    const io = req.app?.get("io");
    notifyReservationCreated(io, result);
    if (PAYMENT_METHODS[method].requiresOnlinePayment) {
      const { notifyAdmin } = require("../services/notification");
      notifyAdmin(
        io,
        "Payment Review Required",
        `New payment for ${result.reservation_code} (${result.total_amount} ETB, ${method}) awaits admin verification.`,
        { type: "PAYMENT_REVIEW", orderId: String(result.id), reservationCode: result.reservation_code }
      );
    }
    checkLowStock(result.pharmacy_id, result.medicine_id);

    res.status(201).json({ message: "መድኃኒቱ በተሳካ ሁኔታ ተይዞልዎታል!", data: serializeReservation(result) });
  } catch (error) {
    console.error("Create reservation error:", error);
    if (error.statusCode === 400 || error.message.includes("በቂ ክምችት")) {
      return res.status(400).json({ error: error.message });
    }
    res.status(500).json({ error: "የማስያዣ ሂደቱ አልተሳካም!" });
  }
};

const getMyReservations = async (req, res) => {
  const phone = (req.query.phone || "").toString();

  let where;
  if (req.user && req.user.id && req.user.role === "customer") {
    where = { user_id: req.user.id };
  } else if (phone) {
    where = { patient_phone: phone };
  } else {
    return res.status(400).json({ error: "ስልክ ቁጥር ያስፈልጋል (phone query parameter)" });
  }

  try {
    const reservations = await prisma.reservations.findMany({
      where,
      include: reservationInclude(),
      orderBy: { created_at: "desc" },
    });

    const result = [];
    for (const r of reservations) {
      const { reservation, expired } = await expireIfDue(r);
      if (expired) {
        const io = req.app?.get("io");
        notifyReservationStatusChanged(io, reservation, "ACTIVE");
      }
      result.push(serializeReservation(reservation));
    }

    res.json(result);
  } catch (error) {
    console.error("Get my reservations error:", error);
    res.status(500).json({ error: "ቦታ ማስያዣዎችን ማምጣት አልተቻለም!" });
  }
};

const getReservation = async (req, res) => {
  try {
    let reservation = await findOwnedReservation(req, req.params.id);
    if (!reservation) {
      return res.status(403).json({ error: "ይህን ቦታ ማስያዣ ለማየት ፈቃድ የለዎትም!" });
    }

    const { reservation: current, expired } = await expireIfDue(reservation);
    if (expired) {
      const io = req.app?.get("io");
      notifyReservationStatusChanged(io, current, "ACTIVE");
    }

    res.json({ data: serializeReservation(current) });
  } catch (error) {
    console.error("Get reservation error:", error);
    res.status(500).json({ error: "ቦታ ማስያዣውን ማምጣት አልተቻለም!" });
  }
};

const cancelReservation = async (req, res) => {
  try {
    const reservation = await findOwnedReservation(req, req.params.id);
    if (!reservation) {
      return res.status(403).json({ error: "ይህን ቦታ ማስያዣ መሰረዝ አይችሉም!" });
    }

    if (!ACTIVE_RESERVATION_STATUSES.includes(reservation.reservation_status)) {
      return res.status(400).json({ error: "ይህ ቦታ ማስያዣ ሊሰረዝ አይችልም!" });
    }

    const result = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`
        UPDATE inventory
        SET reserved_quantity = GREATEST(reserved_quantity - ${reservation.quantity}, 0)
        WHERE pharmacy_id = ${reservation.pharmacy_id}
          AND medicine_id = ${reservation.medicine_id}
      `;

      const payment = await tx.payments.findUnique({
        where: { reservation_id: reservation.id },
      });
      if (payment && payment.status !== "PAID" && payment.status !== "CANCELLED") {
        await tx.payments.update({
          where: { id: payment.id },
          data: { status: "CANCELLED" },
        });
      }

      return tx.reservations.update({
        where: { id: reservation.id },
        data: {
          reservation_status: "CANCELLED",
          status: "REJECTED",
          payment_status: "CANCELLED",
        },
        include: reservationInclude(),
      });
    });

    const io = req.app?.get("io");
    notifyReservationStatusChanged(io, result, reservation.reservation_status);
    res.json({ message: "ቦታ ማስያዣው ተሰርዟል!", data: serializeReservation(result) });
  } catch (error) {
    console.error("Cancel reservation error:", error);
    res.status(500).json({ error: "ቦታ ማስያዣውን መሰረዝ አልተቻለም!" });
  }
};

async function pharmacyGuard(req, res, id) {
  if (!req.user || !["pharmacy", "admin"].includes(req.user.role)) {
    res.status(401).json({ error: "መግቢያ ያስፈልጋል!" });
    return null;
  }
  const reservation = await prisma.reservations.findUnique({
    where: { id: parseInt(id) },
    include: reservationInclude(),
  });
  if (!reservation) {
    res.status(404).json({ error: "ቦታ ማስያዣ አልተገኘም!" });
    return null;
  }
  if (req.user.role === "pharmacy" && reservation.pharmacy_id !== req.user.id) {
    res.status(403).json({ error: "ይህ የእርስዎ ፋርማሲ ቦታ ማስያዣ አይደለም!" });
    return null;
  }
  return reservation;
}

async function transitionReservation(req, res, allowedFrom, to) {
  try {
    const reservation = await pharmacyGuard(req, res, req.params.id);
    if (!reservation) return;

    if (!allowedFrom.includes(reservation.reservation_status)) {
      return res.status(400).json({
        error: `ሁኔታውን ከ ${reservation.reservation_status} ወደ ${to} መቀየር አይቻልም!`,
      });
    }

    if (
      ["PAYMENT_PENDING", "PAYMENT_REJECTED"].includes(reservation.reservation_status) ||
      (PAYMENT_METHODS[reservation.payment_method]?.requiresOnlinePayment &&
        reservation.payment_status !== "PAID")
    ) {
      return res.status(403).json({
        error: "ክፍያው ከመጸደቁ በፊት ትዕዛዙን ማስኬድ አይቻልም!",
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      if (to === "COMPLETED") {
        const finalized = await tx.$queryRaw`
          UPDATE inventory
          SET stock_quantity = GREATEST(stock_quantity - ${reservation.quantity}, 0),
              reserved_quantity = GREATEST(reserved_quantity - ${reservation.quantity}, 0)
          WHERE pharmacy_id = ${reservation.pharmacy_id}
            AND medicine_id = ${reservation.medicine_id}
            AND stock_quantity >= ${reservation.quantity}
          RETURNING id
        `;
        if (!finalized || finalized.length === 0) {
          throw Object.assign(new Error("ክምችት ማስተካከል አልተቻለም!"), { statusCode: 400 });
        }
      }

      return tx.reservations.update({
        where: { id: reservation.id },
        data: {
          reservation_status: to,
          status: LEGACY_STATUS_MAP[to],
          payment_status:
            to === "COMPLETED" && reservation.payment_status === "PENDING" ? "PAID" : undefined,
        },
        include: reservationInclude(),
      });
    });

    const io = req.app?.get("io");
    notifyReservationStatusChanged(io, result, reservation.reservation_status);
    if (to === "COMPLETED") {
      checkLowStock(result.pharmacy_id, result.medicine_id);
    }
    res.json({ message: "ቦታ ማስያዣው ተዘምኗል!", data: serializeReservation(result) });
  } catch (error) {
    console.error("Transition reservation error:", error);
    if (error.statusCode === 400) {
      return res.status(400).json({ error: error.message });
    }
    res.status(500).json({ error: "ሁኔታውን ማዘመን አልተቻለም!" });
  }
}

const confirmReservation = (req, res) => transitionReservation(req, res, ["PENDING"], "CONFIRMED");
const preparingReservation = (req, res) =>
  transitionReservation(req, res, ["CONFIRMED"], "PREPARING");
const readyReservation = (req, res) =>
  transitionReservation(req, res, ["PREPARING", "CONFIRMED"], "READY_FOR_PICKUP");
const completeReservation = (req, res) =>
  transitionReservation(req, res, ["READY_FOR_PICKUP", "PREPARING", "CONFIRMED"], "COMPLETED");

const getPharmacyReservations = async (req, res) => {
  if (!req.user || !["pharmacy", "admin"].includes(req.user.role)) {
    return res.status(401).json({ error: "መግቢያ ያስፈልጋል!" });
  }

  const pharmacyId = req.user.role === "pharmacy" ? req.user.id : parseInt(req.query.pharmacy_id || 0);
  if (!pharmacyId) {
    return res.status(400).json({ error: "pharmacy_id ያስፈልጋል!" });
  }

  const { status, search } = req.query;

  const where = { pharmacy_id: pharmacyId };
  if (status) {
    const normalized = String(status).toUpperCase();
    if (!RESERVATION_STATUSES.includes(normalized)) {
      return res.status(400).json({ error: "ልክ ያልሆነ የማጣሪያ ሁኔታ!" });
    }
    if (req.user.role === "pharmacy" && ["PAYMENT_PENDING", "PAYMENT_REJECTED"].includes(normalized)) {
      return res.status(403).json({ error: "ያልጸደቀ ክፍያ ያላቸው ትዕዛዞችን ማየት አይችሉም!" });
    }
    where.reservation_status = normalized;
  } else {
    where.reservation_status = { notIn: ["PAYMENT_PENDING", "PAYMENT_REJECTED"] };
  }
  if (search) {
    const term = String(search);
    where.OR = [
      { reservation_code: { contains: term, mode: "insensitive" } },
      { patient_phone: { contains: term } },
      { medicines: { name: { contains: term, mode: "insensitive" } } },
    ];
  }

  try {
    const reservations = await prisma.reservations.findMany({
      where,
      include: reservationInclude(),
      orderBy: { created_at: "desc" },
    });

    const result = [];
    for (const r of reservations) {
      const { reservation, expired } = await expireIfDue(r);
      if (expired) {
        const io = req.app?.get("io");
        notifyReservationStatusChanged(io, reservation, "ACTIVE");
      }
      result.push(serializeReservation(reservation));
    }

    res.json(result);
  } catch (error) {
    console.error("Get pharmacy reservations error:", error);
    res.status(500).json({ error: "ቦታ ማስያዣ ማምጣት አልተቻለም!" });
  }
};

const updateReservationStatus = async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  if (!["APPROVED", "REJECTED"].includes(status)) {
    return res.status(400).json({ error: "ልክ ያልሆነ ሁኔታ! APPROVED ወይም REJECTED ብቻ ነው" });
  }

  if (status === "APPROVED") {
    return confirmReservation(req, res);
  }
  return cancelReservation(req, res);
};

module.exports = {
  createReservation,
  getMyReservations,
  getReservation,
  cancelReservation,
  confirmReservation,
  preparingReservation,
  readyReservation,
  completeReservation,
  getPharmacyReservations,
  updateReservationStatus,
};
