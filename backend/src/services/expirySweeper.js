const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const RESERVATION_EXPIRY_HOURS = parseInt(process.env.RESERVATION_EXPIRY_HOURS) || 2;

const ACTIVE_RESERVATION_STATUSES = [
  "PENDING",
  "CONFIRMED",
  "PREPARING",
  "READY_FOR_PICKUP",
  "PAYMENT_PENDING",
];

function computeExpiresAt(now = new Date()) {
  return new Date(now.getTime() + RESERVATION_EXPIRY_HOURS * 60 * 60 * 1000);
}

async function expireReservation(reservation, tx) {
  return tx.$queryRaw`
    UPDATE inventory
    SET reserved_quantity = GREATEST(reserved_quantity - ${reservation.quantity}, 0)
    WHERE pharmacy_id = ${reservation.pharmacy_id}
      AND medicine_id = ${reservation.medicine_id}
  `;
}

async function expireReservations(prismaClient = prisma) {
  const now = new Date();
  const overdue = await prismaClient.reservations.findMany({
    where: {
      reservation_status: { in: ACTIVE_RESERVATION_STATUSES },
      expires_at: { lt: now },
    },
    include: {
      medicines: { select: { id: true, name: true } },
      pharmacies: { select: { id: true, name: true, phone: true } },
    },
  });

  const expired = [];
  for (const reservation of overdue) {
    const result = await prismaClient.$transaction(async (tx) => {
      await expireReservation(reservation, tx);
      await tx.payments.updateMany({
        where: { reservation_id: reservation.id, status: { in: ["PENDING", "PROCESSING"] } },
        data: { status: "CANCELLED" },
      });
      return tx.reservations.update({
        where: { id: reservation.id },
        data: {
          reservation_status: "EXPIRED",
          status: "REJECTED",
          payment_status: "CANCELLED",
        },
      });
    });
    expired.push(result);
  }
  return expired;
}

function startExpirySweeper(io, intervalMs = 60 * 1000) {
  let running = false;
  const sweep = async () => {
    if (running) return;
    running = true;
    try {
      const expired = await expireReservations();
      for (const reservation of expired) {
        const { notifyReservationStatusChanged } = require("./notification");
        notifyReservationStatusChanged(io, reservation, "ACTIVE");
        console.log(`[ExpirySweeper] Reservation ${reservation.reservation_code} expired.`);
      }
    } catch (error) {
      console.error("[ExpirySweeper] error:", error.message);
    } finally {
      running = false;
    }
  };
  const timer = setInterval(sweep, intervalMs);
  timer.unref();
  sweep();
  return timer;
}

module.exports = {
  RESERVATION_EXPIRY_HOURS,
  ACTIVE_RESERVATION_STATUSES,
  computeExpiresAt,
  expireReservations,
  startExpirySweeper,
};
