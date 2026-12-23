const net = require('node:net');

const HOST = 'smtp.gmail.com';
const PORTS = [465, 587];
const TIMEOUT_MS = 10_000;

function getSafeErrorCode(code) {
  return typeof code === 'string' && /^[A-Z0-9_-]{1,32}$/i.test(code)
    ? code
    : 'NETWORK_ERROR';
}

function testTcpConnection(port) {
  return new Promise((resolve) => {
    const startedAt = Date.now();
    let socket;
    let settled = false;
    const timer = setTimeout(() => finish('timed out'), TIMEOUT_MS);

    function finish(status, errorCode) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (socket) socket.destroy();

      resolve({
        host: HOST,
        port,
        status,
        durationMs: Date.now() - startedAt,
        ...(status === 'failed' ? { errorCode: getSafeErrorCode(errorCode) } : {}),
      });
    }

    try {
      socket = net.createConnection({ host: HOST, port });
    } catch (error) {
      finish('failed', error.code);
      return;
    }

    socket.once('connect', () => finish('succeeded'));
    socket.once('error', (error) => finish('failed', error.code));
  });
}

function checkSmtpTcpConnections() {
  return Promise.all(PORTS.map(testTcpConnection));
}

module.exports = { checkSmtpTcpConnections };
