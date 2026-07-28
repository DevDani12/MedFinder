const nodemailer = require("nodemailer");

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

module.exports = { sendEmail, sendReservationConfirmation };