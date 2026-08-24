const prisma = require("../config/database");
const { PAYMENT_METHODS } = require("../services/paymentProvider");
const {
  notifyPaymentUpdated,
  notifyReservationStatusChanged,
} = require("../services/notification");

const APPROVAL_REQUIRED_STATUSES = ["PENDING", "PROCESSING", "FAILED"];
const TERMINAL_STATUSES = ["PAID", "REJECTED", "CANCELLED", "REFUNDED"];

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
    rejection_reason: p.rejection_reason,
    approved_by: p.approved_by,
    approved_at: p.approved_at,
    rejected_by: p.rejected_by,
    rejected_at: p.rejected_at,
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
          payment_method: r.payment_method,
          prescription_url: r.prescription_url,
          customer_message: r.customer_message,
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

exports.listPayments = async (req, res) => {
  const { status } = req.query;
  const where = {};
  if (status) {
    const normalized = String(status).toUpperCase();
    if (!["PENDING", "PROCESSING", "PAID", "FAILED", "REJECTED", "CANCELLED", "REFUNDED"].includes(normalized)) {
      return res.status(400).json({ error: "ልክ ያልሆነ የክፍያ ሁኔታ!" });
    }
    where.status = normalized;
  }

  try {
    const [payments, pendingCount, approvedToday, rejectedToday, revenue] = await Promise.all([
      prisma.payments.findMany({
        where,
        include: paymentInclude(),
        orderBy: { created_at: "desc" },
        take: 100,
      }),
      prisma.payments.count({ where: { status: "PENDING" } }),
      prisma.payments.count({
        where: {
          status: "PAID",
          approved_at: { gte: new Date(new Date().setHours(0, 0, 0, 0)) },
        },
      }),
      prisma.payments.count({
        where: {
          status: "REJECTED",
          rejected_at: { gte: new Date(new Date().setHours(0, 0, 0, 0)) },
        },
      }),
      prisma.payments.aggregate({ where: { status: "PAID" }, _sum: { amount: true } }),
    ]);

    res.json({
      summary: {
        pending: pendingCount,
        approvedToday: approvedToday,
        rejectedToday: rejectedToday,
        totalRevenue: revenue._sum.amount || 0,
      },
      payments: payments.map(serializePayment),
    });
  } catch (error) {
    console.error("Admin list payments error:", error);
    res.status(500).json({ error: "የክፍያ ዝርዝር ማምጣት አልተቻለም!" });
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
    res.json({ data: serializePayment(payment) });
  } catch (error) {
    console.error("Admin get payment error:", error);
    res.status(500).json({ error: "ክፍያውን ማምጣት አልተቻለም!" });
  }
};

exports.approvePayment = async (req, res) => {
  const id = parseInt(req.params.id);
  const adminEmail = req.user?.email || `admin-${req.user?.id || "unknown"}`;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const payment = await tx.payments.findUnique({
        where: { id },
        include: { reservations: { include: { pharmacies: true, medicines: true } } },
      });

      if (!payment) {
        throw Object.assign(new Error("ክፍያ አልተገኘም!"), { statusCode: 404 });
      }

      if (payment.status === "PAID") {
        throw Object.assign(new Error("ክፍያው ቀድሞ ጸድቋል!"), { statusCode: 400 });
      }
      if (TERMINAL_STATUSES.includes(payment.status)) {
        throw Object.assign(new Error("ይህ ክፍያ ለማጽደቅ አይቻልም!"), { statusCode: 400 });
      }

      const reservation = payment.reservations;
      if (!reservation) {
        throw Object.assign(new Error("ቦታ ማስያዣ አልተገኘም!"), { statusCode: 404 });
      }
      if (reservation.reservation_status !== "PAYMENT_PENDING") {
        throw Object.assign(new Error("ክፍያው ከመጸደቁ በፊት ትዕዛዙ ሌላ ሁኔታ ላይ ነው!"), {
          statusCode: 400,
        });
      }
      if (!PAYMENT_METHODS[reservation.payment_method]?.requiresOnlinePayment) {
        throw Object.assign(new Error("ይህ የክፍያ ዘዴ የአስተዳዳሪ ማጽደቅ አይፈልግም!"), { statusCode: 400 });
      }

      const approved = await tx.payments.update({
        where: { id: payment.id },
        data: {
          status: "PAID",
          approved_by: adminEmail,
          approved_at: new Date(),
        },
      });

      const updatedReservation = await tx.reservations.update({
        where: { id: reservation.id },
        data: {
          payment_status: "PAID",
          reservation_status: "CONFIRMED",
          status: "APPROVED",
          expires_at: new Date(Date.now() + 2 * 60 * 60 * 1000),
        },
        include: { pharmacies: true, medicines: true, payments: true },
      });

      return { approved, reservation: updatedReservation };
    });

    const io = req.app?.get("io");
    notifyPaymentUpdated(io, result.reservation, result.approved);
    notifyReservationStatusChanged(io, result.reservation, "PAYMENT_PENDING");

    res.json({
      message: "ክፍያው ጸድቋል! ትዕዛዙ ለፋርማሲው ተልኳል።",
      data: serializePayment({ ...result.approved, reservations: result.reservation }),
    });
  } catch (error) {
    console.error("Admin approve payment error:", error);
    res.status(error.statusCode || 500).json({ error: error.message || "ማጽደቅ አልተቻለም!" });
  }
};

exports.rejectPayment = async (req, res) => {
  const id = parseInt(req.params.id);
  const adminEmail = req.user?.email || `admin-${req.user?.id || "unknown"}`;
  const reason = String(req.body.rejection_reason || "").trim();

  if (!reason) {
    return res.status(400).json({ error: "የውድቅ ምክንያት (rejection reason) ያስፈልጋል!" });
  }
  if (reason.length > 500) {
    return res.status(400).json({ error: "ምክንያቱ ከ500 ቁምፊ መብለጥ የለበትም!" });
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const payment = await tx.payments.findUnique({
        where: { id },
        include: { reservations: true },
      });

      if (!payment) {
        throw Object.assign(new Error("ክፍያ አልተገኘም!"), { statusCode: 404 });
      }
      if (TERMINAL_STATUSES.includes(payment.status)) {
        throw Object.assign(new Error("ይህ ክፍያ ለመውደቅ አይቻልም!"), { statusCode: 400 });
      }

      const reservation = payment.reservations;
      if (!reservation) {
        throw Object.assign(new Error("ቦታ ማስያዣ አልተገኘም!"), { statusCode: 404 });
      }
      if (reservation.reservation_status !== "PAYMENT_PENDING") {
        throw Object.assign(new Error("ክፍያው ከመውደቁ በፊት ትዕዛዙ ሌላ ሁኔታ ላይ ነው!"), {
          statusCode: 400,
        });
      }

      await tx.$queryRaw`
        UPDATE inventory
        SET reserved_quantity = GREATEST(reserved_quantity - ${reservation.quantity}, 0)
        WHERE pharmacy_id = ${reservation.pharmacy_id}
          AND medicine_id = ${reservation.medicine_id}
      `;

      const rejected = await tx.payments.update({
        where: { id: payment.id },
        data: {
          status: "REJECTED",
          rejection_reason: reason,
          rejected_by: adminEmail,
          rejected_at: new Date(),
        },
      });

      const updatedReservation = await tx.reservations.update({
        where: { id: reservation.id },
        data: {
          payment_status: "REJECTED",
          reservation_status: "PAYMENT_REJECTED",
          status: "REJECTED",
        },
        include: { pharmacies: true, medicines: true, payments: true },
      });

      return { rejected, reservation: updatedReservation };
    });

    const io = req.app?.get("io");
    notifyPaymentUpdated(io, result.reservation, result.rejected);
    notifyReservationStatusChanged(io, result.reservation, "PAYMENT_PENDING");

    res.json({
      message: "ክፍያው ውድቅ ተደርጓል!",
      data: serializePayment({ ...result.rejected, reservations: result.reservation }),
    });
  } catch (error) {
    console.error("Admin reject payment error:", error);
    res.status(error.statusCode || 500).json({ error: error.message || "መውደቅ አልተቻለም!" });
  }
};

exports.APPROVAL_REQUIRED_STATUSES = APPROVAL_REQUIRED_STATUSES;
