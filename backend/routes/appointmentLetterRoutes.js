const express = require('express');
const router = express.Router();
const { generateAppointmentLetter, generateBulkAppointmentLetters } = require('../controllers/appointmentLetterController');

router.post('/generate', generateAppointmentLetter);
router.post('/bulk-generate', generateBulkAppointmentLetters);

module.exports = router;