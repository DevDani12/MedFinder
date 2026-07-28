const { PrismaClient } = require("@prisma/client");
const { sendReservationConfirmation } = require("../services/notification");

const prisma = new PrismaClient();

exports.updateReservationStatus = async (req, res) => {
  const pharmacyId = req.user.id;
  const { id } = req.params;
  const { status } = req.body;

  if (!["APPROVED", "REJECTED"].includes(status)) {
    return res.status(400).json({ error: "ልክ ያልሆነ ሁኔታ! APPROVED ወይም REJECTED ብቻ ነው" });
  }

  try {
    const reservation = await prisma.reservations.findUnique({
      where: { id: parseInt(id) }
    });

    if (!reservation) {
      return res.status(404).json({ error: "ቦታ ማስያዣ አልተገኘም" });
    }

    if (reservation.pharmacy_id !== pharmacyId) {
      return res.status(403).json({ error: "ይህ የእርስዎ ቦታ ማስያዣ አይደለም" });
    }

    if (reservation.status !== "PENDING") {
      return res.status(400).json({ error: "ይህ ቦታ ማስያዣ ቀድሞውኑ ተስተናግዷል" });
    }

    const result = await prisma.$transaction(async (tx) => {
      if (status === "REJECTED") {
        await tx.inventory.update({
          where: {
            pharmacy_id_medicine_id: {
              pharmacy_id: reservation.pharmacy_id,
              medicine_id: reservation.medicine_id
            }
          },
          data: {
            stock_quantity: { increment: reservation.quantity }
          }
        });
      }

      return tx.reservations.update({
        where: { id: parseInt(id) },
        data: { status }
      });
    });

    const io = req.app?.get("io");
    if (io) {
      io.emit("reservation:updated", { id: parseInt(id), status, pharmacy_id: pharmacyId });
      io.emit("inventory:updated", { pharmacy_id: pharmacyId });
    }

    const label = status === "APPROVED" ? "ጸድቋል" : "ውድቅ ሆኗል";
    res.json({ message: `ቦታ ማስያዣው ${label}!`, data: result });
  } catch (error) {
    console.error("Update reservation status error:", error);
    res.status(500).json({ error: "ሁኔታውን ማዘመን አልተቻለም!" });
  }
};

exports.createReservation = async (req, res) => {
  const { pharmacy_id, medicine_id, quantity, patient_phone, prescription_url } = req.body;

  if (!pharmacy_id || !medicine_id || !quantity || !patient_phone) {
    return res.status(400).json({ error: "እባክዎ የተሟላ መረጃ ያስገቡ!" });
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const inventory = await tx.inventory.findUnique({
        where: {
          pharmacy_id_medicine_id: {
            pharmacy_id,
            medicine_id
          }
        },
        include: { pharmacies: true, medicines: true }
      });

      if (!inventory || inventory.stock_quantity < quantity) {
        throw new Error("ይቅርታ፣ የጠየቁት መድኃኒት በቂ ክምችት የለውም!");
      }

      await tx.inventory.update({
        where: {
          pharmacy_id_medicine_id: {
            pharmacy_id,
            medicine_id
          }
        },
        data: {
          stock_quantity: { decrement: quantity }
        }
      });

      const reservation = await tx.reservations.create({
        data: {
          pharmacy_id,
          medicine_id,
          quantity,
          patient_phone,
          prescription_url: prescription_url || null,
          status: "PENDING"
        }
      });

      return reservation;
    });

    const io = req.app?.get("io");
    if (io) {
      io.emit("reservation:created", { id: result.id, pharmacy_id, status: "PENDING" });
      io.emit("inventory:updated", { pharmacy_id });
    }

    sendReservationConfirmation(
      patient_phone,
      "Pharmacy",
      "Medicine",
      quantity,
      "0.00",
      result.id
    );

    res.status(201).json({
      message: "መድኃኒቱ በተሳካ ሁኔታ ተይዞልዎታል! በ2 ሰዓት ውስጥ ሄደው መግዛት ይችላሉ።",
      reservation_id: result.id
    });

  } catch (error) {
    console.error("Reservation error:", error);
    if (error.message.includes("በቂ ክምችት")) {
      return res.status(400).json({ error: error.message });
    }
    res.status(500).json({ error: "የማስያዣ ሂደቱ አልተሳካም!" });
  }
};
