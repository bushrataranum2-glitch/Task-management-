const { createHash, timingSafeEqual } = require('node:crypto');

const MIN_SECRET_BYTES = 32;
const MAX_TOKEN_LENGTH = 512;

function smtpDiagnosticAuth(req, res, next) {
  const expectedSecret = process.env.SMTP_DIAGNOSTIC_SECRET;
  if (
    !expectedSecret ||
    Buffer.byteLength(expectedSecret, 'utf8') < MIN_SECRET_BYTES
  ) {
    return res.status(503).json({
      message: 'SMTP diagnostics are not configured.',
    });
  }

  const authorization = req.get('authorization') || '';
  const match = /^Bearer ([^\s]+)$/i.exec(authorization);
  if (!match || match[1].length > MAX_TOKEN_LENGTH) {
    return res.status(401).json({ message: 'Unauthorized.' });
  }

  const expectedHash = createHash('sha256').update(expectedSecret).digest();
  const providedHash = createHash('sha256').update(match[1]).digest();
  if (!timingSafeEqual(expectedHash, providedHash)) {
    return res.status(401).json({ message: 'Unauthorized.' });
  }

  return next();
}

module.exports = { smtpDiagnosticAuth };
