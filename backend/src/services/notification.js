const nodemailer = require("nodemailer");
const {
  sendNotificationToUser,
  sendNotificationToPharmacy,
  sendNotificationToRole,
} = require("./pushService");

let transporter = null;

function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "smtp.ethereal.email",
      port: parseInt(process.env.SMTP_PORT) || 587,
      secure: false,
      auth: {
        user: process.env.SMTP_USER || "",
        pass: process.env.SMTP_PASS || "",
      },
    });
  }
  return transporter;
}

async function sendEmail({ to, subject, text, html }) {
  try {
    const info = await getTransporter().sendMail({
      from: process.env.SMTP_FROM || '"MedFinder" <noreply@medfinder.com>',
      to,
      subject,
      text,
      html,
    });
    console.log("Email sent:", info.messageId);
    return info;
  } catch (error) {
    console.error("Email send error:", error);
    return null;
  }
}

async function sendReservationConfirmation(phone, pharmacyName, medicineName, quantity, totalPrice, bookingId) {
  const subject = `MedFinder - ቦታ ማስያዣ ተረጋግጧል (Booking #${bookingId})`;
  const text = `
    እንኳን ደህና መጡ!
    የእርስዎ ቦታ ማስያዣ ተረጋግጧል።

    ፋርማሲ: ${pharmacyName}
    መድኃኒት: ${medicineName}
    ብዛት: ${quantity}
    ጠቅላላ ዋጋ: ${totalPrice} ብር
    የማስያዣ መለያ: ${bookingId}

    መድኃኒቱ ለ2 ሰዓታት ተይዞ ይቆያል።
  `;

  console.log(`[Notification] SMS to ${phone}: ${text}`);
  return sendEmail({ to: phone.includes("@") ? phone : `${phone}@sms.example.com`, subject, text });
}

function emitSocketEvent(io, event, data) {
  if (io) {
    try {
      io.emit(event, data);
    } catch (error) {
      console.error("Socket emit error:", error);
    }
  }
}

function notifyUser(io, phone, title, message) {
  console.log(`[Notification:user:${phone}] ${title} — ${message}`);
  emitSocketEvent(io, "notification:user", { phone, title, message, at: new Date().toISOString() });
}

function notifyPharmacy(io, pharmacyId, title, message) {
  console.log(`[Notification:pharmacy:${pharmacyId}] ${title} — ${message}`);
  emitSocketEvent(io, "notification:pharmacy", { pharmacy_id: pharmacyId, title, message, at: new Date().toISOString() });
}

function notifyAdmin(io, title, message) {
  console.log(`[Notification:admin] ${title} — ${message}`);
  emitSocketEvent(io, "notification:admin", { title, message, at: new Date().toISOString() });
}

function notifyReservationCreated(io, reservation) {
  const message = `New reservation ${reservation.reservation_code}: ${reservation.quantity} x ${reservation.medicines?.name || "Medicine"} (${reservation.total_amount} ETB).`;
  notifyPharmacy(io, reservation.pharmacy_id, "New Reservation", message);
  notifyUser(io, reservation.patient_phone, "Reservation Created", `Your reservation ${reservation.reservation_code} has been created.`);

  const userId = reservation.user_id || reservation.users?.id;
  const customerName = reservation.users?.full_name || reservation.users?.username || "a customer";
  if (userId) {
    sendNotificationToUser(userId, {
      title: "📦 Order Created",
      body: `Your order ${reservation.reservation_code} has been created and sent to the pharmacy.`,
      data: { type: "ORDER_CREATED", orderId: String(reservation.id), reservationCode: reservation.reservation_code },
    });
  }
  sendNotificationToPharmacy(reservation.pharmacy_id, {
    title: "🛒 New Order",
    body: `You received a new medicine order from ${customerName} (${reservation.reservation_code}).`,
    data: { type: "NEW_ORDER", orderId: String(reservation.id), reservationCode: reservation.reservation_code },
  });
  sendNotificationToRole("ADMIN", {
    title: "🛒 New Order",
    body: `New order ${reservation.reservation_code} requires review (${reservation.total_amount} ETB).`,
    data: { type: "ORDER_REVIEW", orderId: String(reservation.id), reservationCode: reservation.reservation_code },
  });

  emitSocketEvent(io, "reservation:created", {
    id: reservation.id,
    reservation_code: reservation.reservation_code,
    pharmacy_id: reservation.pharmacy_id,
    status: reservation.reservation_status,
  });
}

function notifyReservationStatusChanged(io, reservation, oldStatus) {
  const statusLabels = {
    PENDING: "PENDING",
    PAYMENT_PENDING: "PAYMENT PENDING",
    PAYMENT_REJECTED: "PAYMENT REJECTED",
    CONFIRMED: "CONFIRMED",
    PREPARING: "PREPARING",
    READY_FOR_PICKUP: "READY_FOR_PICKUP",
    COMPLETED: "COMPLETED",
    CANCELLED: "CANCELLED",
    EXPIRED: "EXPIRED",
  };
  const newStatus = statusLabels[reservation.reservation_status] || reservation.reservation_status;
  const userTitle = `Reservation ${newStatus.replace(/_/g, " ")}`;
  const pharmacyTitle = `Reservation ${newStatus.replace(/_/g, " ")}`;
  const detail = `Reservation ${reservation.reservation_code} moved from ${oldStatus} to ${newStatus}.`;

  notifyUser(io, reservation.patient_phone, userTitle, detail);
  notifyPharmacy(io, reservation.pharmacy_id, pharmacyTitle, detail);

  const userId = reservation.user_id || reservation.users?.id;
  const pushByStatus = {
    CONFIRMED: { title: "💊 Order Approved", body: `Your order ${reservation.reservation_code} has been approved by the pharmacy.`, type: "ORDER_CONFIRMED" },
    PREPARING: { title: "🔧 Order Being Prepared", body: `Your order ${reservation.reservation_code} is being prepared.`, type: "ORDER_PREPARING" },
    READY_FOR_PICKUP: { title: "🛍️ Order Ready for Pickup", body: `Your order ${reservation.reservation_code} is ready for pickup.`, type: "ORDER_READY" },
    COMPLETED: { title: "✅ Order Completed", body: `Your order ${reservation.reservation_code} has been completed. Thank you!`, type: "ORDER_COMPLETED" },
    CANCELLED: { title: "❌ Order Cancelled", body: `Your order ${reservation.reservation_code} has been cancelled.`, type: "ORDER_CANCELLED" },
    EXPIRED: { title: "⏰ Order Expired", body: `Your order ${reservation.reservation_code} has expired.`, type: "ORDER_EXPIRED" },
    PAYMENT_REJECTED: { title: "💳 Payment Rejected", body: `Payment for order ${reservation.reservation_code} was rejected.`, type: "PAYMENT_REJECTED" },
  };
  const push = pushByStatus[reservation.reservation_status];
  if (push) {
    if (userId) {
      sendNotificationToUser(userId, {
        title: push.title,
        body: push.body,
        data: { type: push.type, orderId: String(reservation.id), reservationCode: reservation.reservation_code },
      });
    }
    if (["CONFIRMED", "COMPLETED", "CANCELLED"].includes(reservation.reservation_status)) {
      sendNotificationToPharmacy(reservation.pharmacy_id, {
        title: push.title,
        body: `Order ${reservation.reservation_code} is now ${reservation.reservation_status}.`,
        data: { type: push.type, orderId: String(reservation.id), reservationCode: reservation.reservation_code },
      });
    }
  }

  emitSocketEvent(io, "reservation:updated", {
    id: reservation.id,
    reservation_code: reservation.reservation_code,
    pharmacy_id: reservation.pharmacy_id,
    status: newStatus,
  });
  emitSocketEvent(io, "inventory:updated", { pharmacy_id: reservation.pharmacy_id });
}

function notifyPaymentUpdated(io, reservation, payment) {
  const title = `Payment ${payment.status}`;
  const detail = `Payment for reservation ${reservation.reservation_code} is now ${payment.status} (${payment.method}).`;
  notifyUser(io, reservation.patient_phone, title, detail);
  notifyPharmacy(io, reservation.pharmacy_id, title, detail);

  const userId = reservation.user_id || reservation.users?.id;
  const code = reservation.reservation_code;
  const pushByStatus = {
    PENDING: { title: "💳 Payment Submitted", body: `Your payment for order ${code} has been submitted.`, type: "PAYMENT_SUBMITTED" },
    PROCESSING: { title: "💳 Payment Processing", body: `Your payment for order ${code} is being processed.`, type: "PAYMENT_PROCESSING" },
    PAID: { title: "💳 Payment Approved", body: `Your payment for order ${code} has been approved.`, type: "PAYMENT_APPROVED" },
    REJECTED: { title: "💳 Payment Rejected", body: `Your payment for order ${code} was rejected.`, type: "PAYMENT_REJECTED" },
    FAILED: { title: "💳 Payment Failed", body: `Your payment for order ${code} failed. Please try again.`, type: "PAYMENT_FAILED" },
    CANCELLED: { title: "💳 Payment Cancelled", body: `Your payment for order ${code} was cancelled.`, type: "PAYMENT_CANCELLED" },
  };
  const push = pushByStatus[payment.status];
  if (push) {
    if (userId) {
      sendNotificationToUser(userId, {
        title: push.title,
        body: push.body,
        data: { type: push.type, orderId: String(reservation.id), reservationCode: code, paymentId: String(payment.id) },
      });
    }
    sendNotificationToPharmacy(reservation.pharmacy_id, {
      title: push.title,
      body: `Order ${code} payment is now ${payment.status}.`,
      data: { type: push.type, orderId: String(reservation.id), reservationCode: code, paymentId: String(payment.id) },
    });
    if (["PENDING", "PROCESSING"].includes(payment.status)) {
      sendNotificationToRole("ADMIN", {
        title: "💳 Payment Review",
        body: `A new payment for order ${code} (${payment.amount} ETB) requires admin approval.`,
        data: { type: "PAYMENT_REVIEW", orderId: String(reservation.id), reservationCode: code, paymentId: String(payment.id) },
      });
    }
  }

  emitSocketEvent(io, "payment:updated", {
    id: payment.id,
    reservation_id: reservation.id,
    reservation_code: reservation.reservation_code,
    pharmacy_id: reservation.pharmacy_id,
    status: payment.status,
  });
}

function notifyAdmin(io, title, message, data) {
  console.log(`[Notification:admin] ${title} — ${message}`);
  emitSocketEvent(io, "notification:admin", { title, message, at: new Date().toISOString() });
  sendNotificationToRole("ADMIN", {
    title,
    body: message,
    data: data || { type: "ADMIN_ALERT" },
  });
}

function notifyNewPharmacyRegistration(io, pharmacy) {
  const message = `New pharmacy "${pharmacy.name}" (${pharmacy.city}) registered and awaits approval.`;
  notifyAdmin(io, "🏥 New Pharmacy Registration", message, {
    type: "PHARMACY_REGISTERED",
    pharmacyId: String(pharmacy.id),
  });
}

function notifyNewCustomerRegistration(io, user) {
  const message = `New customer "${user.username}" registered.`;
  notifyAdmin(io, "👤 New Customer Registration", message, {
    type: "CUSTOMER_REGISTERED",
    userId: String(user.id),
  });
}

function notifyLowStock(io, pharmacyId, medicineName) {
  notifyPharmacy(io, pharmacyId, "Low Inventory", `"${medicineName}" is low in stock or out of stock.`);
  sendNotificationToPharmacy(pharmacyId, {
    title: "📉 Low Inventory",
    body: `"${medicineName}" is low in stock or out of stock. Please restock.`,
    data: { type: "LOW_STOCK", medicine: medicineName },
  });
}

module.exports = {
  sendEmail,
  sendReservationConfirmation,
  emitSocketEvent,
  notifyUser,
  notifyPharmacy,
  notifyAdmin,
  notifyReservationCreated,
  notifyReservationStatusChanged,
  notifyPaymentUpdated,
  notifyNewPharmacyRegistration,
  notifyNewCustomerRegistration,
  notifyLowStock,
};
