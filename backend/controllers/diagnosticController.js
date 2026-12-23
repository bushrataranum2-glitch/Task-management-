const { checkSmtpTcpConnections } = require('../utils/smtpTcpCheck');

const getSmtpConnectivity = async (req, res, next) => {
  try {
    const results = await checkSmtpTcpConnections();
    res.json({ results });
  } catch (error) {
    next(error);
  }
};

module.exports = { getSmtpConnectivity };
