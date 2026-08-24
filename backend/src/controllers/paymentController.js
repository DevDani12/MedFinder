const prisma = require("../config/database");
const {
  PAYMENT_METHODS,
  PAYMENT_STATUS,
  getProviderForMethod,
  verifyWebhookSignature,
  MOCK_WEBHOOKS_ENABLED,
} = require("../services/paymentProvider");
const {
  notifyPaymentUpdated,
  notifyReservationStatusChanged,
} = require("../services/notification");

function paymentInclude() {
  return {
    reservations: {
      include: {
        pharmacies: true,
        medicines: true,
        payments: true,
        users: {
          select: { id: true, username: true, full_name: true, email: true, phone: true, national_id: true, location: true },
        },
      },
    },
  };
}

function serializePayment(p) {
  const r = p.reservations;
  return {
    id: p.id,
    reservation_id: p.reservation_id,
    reservation_code: r?.reservation_code,
    patient_phone: p.patient_phone,
    amount: p.amount,
    method: p.method,
    provider: p.provider,
    provider_reference: p.provider_reference,
    provider_status: p.provider_status,
    status: p.status,
    created_at: p.created_at,
    updated_at: p.updated_at,
    reservation: r
      ? {
          id: r.id,
          reservation_code: r.reservation_code,
          reservation_status: r.reservation_status,
          payment_status: r.payment_status,
          quantity: r.quantity,
          unit_price: r.unit_price,
          total_amount: r.total_amount,
          pharmacy: r.pharmacies
            ? { id: r.pharmacies.id, name: r.pharmacies.name, phone: r.pharmacies.phone }
            : null,
          medicine: r.medicines
            ? { id: r.medicines.id, name: r.medicines.name, dosage: r.medicines.dosage }
            : null,
          user: r.users
            ? { id: r.users.id, username: r.users.username, full_name: r.users.full_name, email: r.users.email, phone: r.users.phone }
            : null,
        }
      : null,
  };
}

async function processWebhook({ providerReference, outcome, providerTransactionId }, io) {
  const payment = await prisma.payments.findFirst({
    where: { provider_reference: providerReference },
  });
  if (!payment) {
    return { ok: false, statusCode: 404, error: "Payment not found for the given reference." };
  }

  if (["PAID", "CANCELLED", "REFUNDED", "FAILED", "REJECTED"].includes(payment.status)) {
    return { ok: true, idempotent: true, data: serializePayment(payment) };
  }

  const updated = await prisma.$transaction(async (tx) => {
    const current = await tx.payments.findUnique({ where: { id: payment.id } });
    if (["PAID", "CANCELLED", "REFUNDED", "FAILED", "REJECTED"].includes(current.status)) {
      return { idempotent: true, payment: current };
    }

    let updatedPayment;
    let updatedReservation;
    if (outcome === "SUCCESS") {
      updatedPayment = await tx.payments.update({
        where: { id: payment.id },
        data: {
          status: PAYMENT_STATUS.PAID,
          provider_status: "SUCCESS",
          approved_by: "PAYMENT_PROVIDER",
          approved_at: new Date(),
        },
      });
      updatedReservation = await tx.reservations.update({
        where: { id: payment.reservation_id },
        data: {
          payment_status: PAYMENT_STATUS.PAID,
          reservation_status: "CONFIRMED",
          status: "APPROVED",
        },
        include: { pharmacies: true, medicines: true, payments: true },
      });
    } else {
      updatedPayment = await tx.payments.update({
        where: { id: payment.id },
        data: { status: PAYMENT_STATUS.FAILED, provider_status: "FAILED" },
      });
      updatedReservation = await tx.reservations.update({
        where: { id: payment.reservation_id },
        data: { payment_status: PAYMENT_STATUS.FAILED },
        include: { pharmacies: true, medicines: true, payments: true },
      });
    }
    return { idempotent: false, payment: updatedPayment, reservation: updatedReservation };
  });

  if (!updated.idempotent) {
    notifyPaymentUpdated(io, updated.reservation, updated.payment);
    if (updated.reservation.reservation_status === "CONFIRMED") {
      notifyReservationStatusChanged(io, updated.reservation, "PENDING");
    }
  }

  const fresh = await prisma.payments.findUnique({
    where: { id: payment.id },
    include: { reservations: { include: { pharmacies: true, medicines: true, payments: true } } },
  });
  return { ok: true, idempotent: updated.idempotent, data: serializePayment(fresh) };
}

exports.createPayment = async (req, res) => {
  const { reservation_id } = req.body;
  const phone = (req.body.phone || req.query.phone || "").toString();
  const code = (req.body.code || req.query.code || "").toString();

  if (!reservation_id) {
    return res.status(400).json({ error: "reservation_id ያስፈልጋል!" });
  }

  try {
    const reservation = await prisma.reservations.findUnique({
      where: { id: parseInt(reservation_id) },
      include: { payments: true },
    });

    if (!reservation) {
      return res.status(404).json({ error: "ቦታ ማስያዣ አልተገኘም!" });
    }

    const isPharmacyOrAdmin = req.user && ["pharmacy", "admin"].includes(req.user.role);
    const isOwner = phone && reservation.patient_phone === phone && code && reservation.reservation_code === code;
    if (!isPharmacyOrAdmin && !isOwner) {
      return res.status(403).json({ error: "ይህ ክፍያ ለመጀመር ፈቃድ የለዎትም!" });
    }

    const method = reservation.payment_method || "PAY_AT_PHARMACY";
    if (!PAYMENT_METHODS[method].requiresOnlinePayment) {
      return res.status(400).json({ error: "ይህ ቦታ ማስያዣ የመስመር ላይ ክፍያ አይፈልግም!" });
    }

    if (!["PENDING", "CONFIRMED", "PAYMENT_PENDING"].includes(reservation.reservation_status)) {
      return res.status(400).json({ error: "ይህ ቦታ ማስያዣ ክፍያ ለመጀመር አይመችም!" });
    }

    const existing = reservation.payments[0];
    if (existing && existing.status === "REJECTED") {
      return res.status(400).json({ error: "የተወደቀ ክፍያ እንደገና ለመጀመር retry ይጠቀሙ!" });
    }
    if (existing && existing.provider_reference) {
      const fresh = await prisma.payments.findUnique({
        where: { id: existing.id },
        include: paymentInclude(),
      });
      return res.json({ message: "ክፍያው ቀድሞ ተጀምሯል!", data: serializePayment(fresh) });
    }

    const provider = getProviderForMethod(method);
    const created = await provider.createPayment({
      amount: reservation.total_amount,
      phone: reservation.patient_phone,
      idempotencyKey: `res-${reservation.reservation_code}`,
    });

    const paymentRecord = existing
      ? await prisma.payments.update({
          where: { id: existing.id },
          data: {
            provider: created.provider,
            provider_reference: created.providerReference,
            provider_status: created.providerStatus,
            status: created.status,
          },
        })
      : await prisma.payments.create({
          data: {
            reservation_id: reservation.id,
            patient_phone: reservation.patient_phone,
            amount: reservation.total_amount,
            method,
            provider: created.provider,
            provider_reference: created.providerReference,
            provider_status: created.providerStatus,
            idempotency_key: `res-${reservation.reservation_code}`,
            status: created.status,
          },
        });

    const payment = await prisma.payments.findUnique({
      where: { id: paymentRecord.id },
      include: paymentInclude(),
    });

    res.json({ message: "ክፍያ ተጀምሯል!", data: serializePayment(payment) });
  } catch (error) {
    console.error("Create payment error:", error);
    res.status(500).json({ error: "ክፍያ ማስጀመር አልተቻለም!" });
  }
};

exports.getPayment = async (req, res) => {
  try {
    const payment = await prisma.payments.findUnique({
      where: { id: parseInt(req.params.id) },
      include: paymentInclude(),
    });
    if (!payment) {
      return res.status(404).json({ error: "ክፍያ አልተገኘም!" });
    }

    const phone = (req.query.phone || "").toString();
    const code = (req.query.code || "").toString();
    const isPharmacyOrAdmin = req.user && ["pharmacy", "admin"].includes(req.user.role);
    const isOwner =
      phone &&
      payment.patient_phone === phone &&
      code &&
      payment.reservations?.reservation_code === code;
    if (!isPharmacyOrAdmin && !isOwner) {
      return res.status(403).json({ error: "ይህን ክፍያ ለማየት ፈቃድ የለዎትም!" });
    }

    if (payment.status === PAYMENT_STATUS.PENDING || payment.status === PAYMENT_STATUS.PROCESSING) {
      const provider = getProviderForMethod(payment.method);
      const verified = await provider.verifyPayment({
        providerReference: payment.provider_reference,
      });
      const updated = await prisma.payments.update({
        where: { id: payment.id },
        data: {
          provider_status: verified.providerStatus,
          status: verified.status,
        },
        include: paymentInclude(),
      });
      return res.json({ data: serializePayment(updated) });
    }

    res.json({ data: serializePayment(payment) });
  } catch (error) {
    console.error("Get payment error:", error);
    res.status(500).json({ error: "ክፍያውን ማምጣት አልተቻለም!" });
  }
};

exports.retryPayment = async (req, res) => {
  const id = parseInt(req.params.id);
  const phone = (req.body.phone || req.query.phone || "").toString();
  const code = (req.body.code || req.query.code || "").toString();

  try {
    const result = await prisma.$transaction(async (tx) => {
      const payment = await tx.payments.findUnique({
        where: { id },
        include: { reservations: { include: { pharmacies: true, medicines: true } } },
      });

      if (!payment) {
        throw Object.assign(new Error("ክፍያ አልተገኘም!"), { statusCode: 404 });
      }

      const isPharmacyOrAdmin = req.user && ["pharmacy", "admin"].includes(req.user.role);
      const isOwner =
        phone &&
        payment.patient_phone === phone &&
        code &&
        payment.reservations?.reservation_code === code;
      if (!isPharmacyOrAdmin && !isOwner) {
        throw Object.assign(new Error("ይህን ክፍያ እንደገና ለመጀመር ፈቃድ የለዎትም!"), { statusCode: 403 });
      }

      if (payment.status !== "REJECTED") {
        throw Object.assign(new Error("የተወደቀ ክፍያ ብቻ እንደገና መጀመር ይቻላል!"), { statusCode: 400 });
      }

      const reservation = payment.reservations;
      if (!reservation || reservation.reservation_status !== "PAYMENT_REJECTED") {
        throw Object.assign(new Error("ይህ ትዕዛዝ እንደገና ለመጀመር አይመችም!"), { statusCode: 400 });
      }

      const method = reservation.payment_method || "PAY_AT_PHARMACY";
      if (!PAYMENT_METHODS[method].requiresOnlinePayment) {
        throw Object.assign(new Error("ይህ የክፍያ ዘዴ እንደገና መጀመር አይፈልግም!"), { statusCode: 400 });
      }

      const reservedRows = await tx.$queryRaw`
        UPDATE inventory
        SET reserved_quantity = reserved_quantity + ${reservation.quantity}
        WHERE pharmacy_id = ${reservation.pharmacy_id}
          AND medicine_id = ${reservation.medicine_id}
          AND stock_quantity - reserved_quantity >= ${reservation.quantity}
        RETURNING id
      `;
      if (!reservedRows || reservedRows.length === 0) {
        throw Object.assign(new Error("ይቅርታ፣ የጠየቁት መድኃኒት በቂ ክምችት የለውም!"), { statusCode: 400 });
      }

      const provider = getProviderForMethod(method);
      const created = await provider.createPayment({
        amount: reservation.total_amount,
        phone: reservation.patient_phone,
        idempotencyKey: `res-${reservation.reservation_code}-retry`,
      });

      const updatedPayment = await tx.payments.update({
        where: { id: payment.id },
        data: {
          status: PAYMENT_STATUS.PENDING,
          provider: created.provider,
          provider_reference: created.providerReference,
          provider_status: created.providerStatus,
          rejection_reason: null,
          rejected_by: null,
          rejected_at: null,
        },
      });

      const updatedReservation = await tx.reservations.update({
        where: { id: reservation.id },
        data: {
          payment_status: PAYMENT_STATUS.PENDING,
          reservation_status: "PAYMENT_PENDING",
          status: "PENDING",
          expires_at: new Date(Date.now() + 2 * 60 * 60 * 1000),
        },
        include: { pharmacies: true, medicines: true, payments: true },
      });

      return { updatedPayment, reservation: updatedReservation };
    });

    const io = req.app?.get("io");
    notifyPaymentUpdated(io, result.reservation, result.updatedPayment);
    notifyReservationStatusChanged(io, result.reservation, "PAYMENT_REJECTED");
    const { notifyAdmin } = require("../services/notification");
    notifyAdmin(
      io,
      "Payment Review Required",
      `Retried payment for ${result.reservation.reservation_code} awaits admin verification.`
    );

    res.json({
      message: "ክፍያው እንደገና ተጀምሯል! አስተዳዳሪ ማጽደቅ ይጠበቃል።",
      data: serializePayment({ ...result.updatedPayment, reservations: result.reservation }),
    });
  } catch (error) {
    console.error("Retry payment error:", error);
    res.status(error.statusCode || 500).json({ error: error.message || "እንደገና መጀመር አልተቻለም!" });
  }
};

exports.paymentWebhook = async (req, res) => {
  if (!process.env.PAYMENT_WEBHOOK_SECRET && process.env.NODE_ENV === "production") {
    return res.status(503).json({ error: "Webhook is not configured on this server." });
  }

  const signature = req.headers["x-medfinder-signature"] || req.headers["x-signature"] || "";
  if (!verifyWebhookSignature(req.body, signature)) {
    return res.status(401).json({ error: "ልክ ያልሆነ የድረ-ገጽ ማረጋገጫ (webhook signature)!" });
  }

  try {
    const providerName = (req.query.provider || "mock").toLowerCase();
    const provider = getProviderForMethod(
      providerName === "pay_at_pharmacy" ? "PAY_AT_PHARMACY" : providerName === "cbebirr" ? "CBE_BIRR" : providerName === "telebirr" ? "TELEBIRR" : "BANK_TRANSFER"
    );
    const parsed = provider.parseWebhook(req.body);

    const result = await processWebhook(
      {
        providerReference: parsed.providerReference,
        outcome: parsed.outcome,
        providerTransactionId: parsed.providerTransactionId,
      },
      req.app?.get("io")
    );

    if (!result.ok) {
      return res.status(result.statusCode).json({ error: result.error });
    }

    res.json({ received: true, idempotent: result.idempotent, data: result.data });
  } catch (error) {
    console.error("Payment webhook error:", error);
    res.status(500).json({ error: "Webhook ማስኬድ አልተቻለም!" });
  }
};

exports.simulateWebhook = async (req, res) => {
  if (!MOCK_WEBHOOKS_ENABLED) {
    return res.status(404).json({ error: "Not available in this environment." });
  }
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({ error: "ይህን ተግባር ለማከናወን ፈቃድ የለዎትም!" });
  }

  const { payment_id, provider_reference, outcome } = req.body;
  if (!outcome || !["SUCCESS", "FAILED"].includes(outcome)) {
    return res.status(400).json({ error: "outcome must be SUCCESS or FAILED" });
  }

  try {
    const payment = payment_id
      ? await prisma.payments.findUnique({ where: { id: parseInt(payment_id) } })
      : await prisma.payments.findFirst({ where: { provider_reference } });

    if (!payment) {
      return res.status(404).json({ error: "ክፍያ አልተገኘም!" });
    }

    const provider = getProviderForMethod(payment.method);
    const webhook = provider.buildSignedWebhook({
      providerReference: payment.provider_reference,
      outcome,
      providerTransactionId: `SIM-${Date.now()}`,
    });

    const result = await processWebhook(
      {
        providerReference: webhook.payload.reference,
        outcome: webhook.payload.outcome,
        providerTransactionId: webhook.payload.provider_transaction_id,
      },
      req.app?.get("io")
    );

    res.json({ simulated: true, idempotent: result.idempotent, data: result.data });
  } catch (error) {
    console.error("Simulate webhook error:", error);
    res.status(500).json({ error: "Webhook ማስመሰል አልተቻለም!" });
  }
};
