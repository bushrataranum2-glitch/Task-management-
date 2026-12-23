
const nodemailer = require('nodemailer');

const SMTP_TIMEOUTS = {
  connectionTimeout: 10_000,
  greetingTimeout: 10_000,
  socketTimeout: 20_000,
};

function normalizeRequestId(requestId) {
  return typeof requestId === 'string' && /^[a-f0-9-]{36}$/i.test(requestId)
    ? requestId
    : 'manual';
}

function logSmtpEvent(requestId, event, details = {}) {
  console.log('[SMTP]', {
    requestId: normalizeRequestId(requestId),
    event,
    ...details,
  });
}

function getErrorCode(error) {
  if (Number.isInteger(error?.code)) return error.code;

  if (
    typeof error?.code === 'string' &&
    /^[A-Z0-9_-]{1,32}$/i.test(error.code)
  ) {
    return error.code;
  }

  return undefined;
}

function classifySmtpError(stage, error) {
  const code = getErrorCode(error);
  const responseCode = error?.responseCode;

  const tlsSignal = [
    code,
    typeof error?.command === 'string' ? error.command : '',
    typeof error?.message === 'string' ? error.message : '',
  ].join(' ');

  if (code === 'ESMTP_CONFIG') return 'configuration';

  if (code === 'EAUTH' || responseCode === 534 || responseCode === 535) {
    return 'authentication';
  }

  if (/(TLS|SSL|CERT|STARTTLS)/i.test(tlsSignal)) {
    return 'tls';
  }

  if (
    [
      'ECONNECTION',
      'ECONNREFUSED',
      'ECONNRESET',
      'EHOSTUNREACH',
      'ENETUNREACH',
      'ENOTFOUND',
      'EAI_AGAIN',
      'ETIMEDOUT',
      'ESOCKET',
    ].includes(code)
  ) {
    return 'network-or-transport';
  }

  if (stage === 'send' && Number.isInteger(responseCode) && responseCode >= 400) {
    return 'smtp-delivery-rejected';
  }

  if (stage === 'verify' && Number.isInteger(responseCode) && responseCode >= 400) {
    return 'smtp-verification-rejected';
  }

  return 'unknown';
}

function logSmtpFailure(requestId, stage, error) {
  console.error('[SMTP] Operation failed', {
    requestId: normalizeRequestId(requestId),
    stage,
    category: classifySmtpError(stage, error),
    errorName: error?.name,
    errorCode: getErrorCode(error),
    smtpResponseCode: Number.isInteger(error?.responseCode)
      ? error.responseCode
      : undefined,
  });
}

function getSmtpSettings(requestId) {
  const port = Number(process.env.SMTP_PORT);
  const missing = [];

  if (!process.env.SMTP_HOST) missing.push('SMTP_HOST');

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    missing.push('SMTP_PORT');
  }

  if (!process.env.SMTP_USER) missing.push('SMTP_USER');
  if (!process.env.SMTP_PASSWORD) missing.push('SMTP_PASSWORD');
  if (!process.env.SMTP_FROM) missing.push('SMTP_FROM');

  if (missing.length) {
    logSmtpEvent(requestId, 'configuration-incomplete', { missing });

    const error = new Error('Email delivery is not configured.');
    error.code = 'ESMTP_CONFIG';

    throw error;
  }

  const settings = {
    host: process.env.SMTP_HOST,
    port,
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER,
    password: process.env.SMTP_PASSWORD,
    from: process.env.SMTP_FROM,
  };

  const gmailConfigMatches =
    settings.host === 'smtp.gmail.com' &&
    (
      (settings.port === 587 && !settings.secure) ||
      (settings.port === 465 && settings.secure)
    );

  logSmtpEvent(requestId, 'configuration-checked', {
    gmailConfigMatches,
    hostIsGmail: settings.host === 'smtp.gmail.com',
    port: settings.port,
    secure: settings.secure,
    userConfigured: Boolean(settings.user),
    passwordConfigured: Boolean(settings.password),
    senderConfigured: Boolean(settings.from),
  });

  return settings;
}

function createTransporter(settings) {
  return nodemailer.createTransport({
    host: settings.host,
    port: settings.port,
    secure: settings.secure,

    // Port 587 uses STARTTLS.
    // Port 465 uses implicit TLS.
    requireTLS: settings.port === 587,

    auth: {
      user: settings.user,
      pass: settings.password,
    },

    ...SMTP_TIMEOUTS,
  });
}

async function verifyTransporter(transporter, requestId) {
  logSmtpEvent(requestId, 'verify-start');

  try {
    await transporter.verify();
    logSmtpEvent(requestId, 'verify-succeeded');
  } catch (error) {
    logSmtpFailure(requestId, 'verify', error);
    throw error;
  }
}

async function verifySmtpConnection(requestId = 'manual') {
  const settings = getSmtpSettings(requestId);
  const transporter = createTransporter(settings);

  try {
    await verifyTransporter(transporter, requestId);
    return true;
  } finally {
    transporter.close();
  }
}

async function sendVerificationEmail(email, otp, requestId = 'manual') {
  const settings = getSmtpSettings(requestId);
  const transporter = createTransporter(settings);

  let stage = 'verify';

  try {
    await verifyTransporter(transporter, requestId);

    stage = 'send';

    logSmtpEvent(requestId, 'send-start');

    await transporter.sendMail({
      from: settings.from,
      to: email,
      subject: 'Your TaskFlow verification code',
      text: `Your TaskFlow verification code is ${otp}. It expires in 5 minutes.`,
      html: `
        <div style="font-family: Arial, sans-serif;">
          <h2>TaskFlow Verification</h2>
          <p>Your verification code is:</p>
          <h1>${otp}</h1>
          <p>This code expires in 5 minutes.</p>
        </div>
      `,
    });

    logSmtpEvent(requestId, 'send-succeeded');
  } catch (error) {
    if (stage === 'send') {
      logSmtpFailure(requestId, 'send', error);
    }

    throw error;
  } finally {
    transporter.close();
  }
}

module.exports = {
  sendVerificationEmail,
  verifySmtpConnection,
};