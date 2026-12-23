const nodemailer = require('nodemailer');

async function sendVerificationEmail(email, otp) {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM } = process.env;
  const port = Number(SMTP_PORT);

  if (!SMTP_HOST || !Number.isInteger(port) || !SMTP_USER || !SMTP_PASSWORD || !SMTP_FROM) {
    throw new Error(
      'Email delivery is not configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, and SMTP_FROM.'
    );
  }

  const transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASSWORD,
    },
  });

  await transporter.sendMail({
    from: SMTP_FROM,
    to: email,
    subject: 'Your TaskFlow verification code',
    text: `Your TaskFlow verification code is ${otp}. It expires in 5 minutes.`,
    html: `<p>Your TaskFlow verification code is <strong>${otp}</strong>.</p><p>It expires in 5 minutes.</p>`,
  });
}

module.exports = { sendVerificationEmail };
