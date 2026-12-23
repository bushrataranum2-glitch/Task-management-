const express = require('express');
const { getSmtpConnectivity } = require('../controllers/diagnosticController');
const { smtpDiagnosticAuth } = require('../middleware/smtpDiagnosticAuth');

const router = express.Router();

router.get('/smtp-connectivity', smtpDiagnosticAuth, getSmtpConnectivity);

module.exports = router;
