const express = require('express');
const router = express.Router();
const { generateAppointmentLetter } = require('../controllers/appointmentLetterController');

router.post('/generate', generateAppointmentLetter);

module.exports = router;
