const { checkSmtpTcpConnections } = require('./utils/smtpTcpCheck');

async function main() {
  const results = await checkSmtpTcpConnections();
  for (const result of results) {
    const errorCode = result.errorCode ? ` (${result.errorCode})` : '';
    console.log(
      `[SMTP TCP] ${result.host}:${result.port} ${result.status}${errorCode} in ${result.durationMs}ms`
    );
  }
  if (results.some((result) => result.status !== 'succeeded')) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error('[SMTP TCP] Diagnostic failed', error.code || error.name);
  process.exitCode = 1;
});
