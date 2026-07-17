const express = require('express');
const router = express.Router();
const { generateCertificate, generateBulkCertificates } = require('../controllers/certificateController');

router.post('/generate', generateCertificate);
router.post('/bulk-generate', generateBulkCertificates);

module.exports = router;
