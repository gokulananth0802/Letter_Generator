const express = require('express');
const router = express.Router();
const { generateExperienceLetter } = require('../controllers/experienceLetterController');

router.post('/generate', generateExperienceLetter);

module.exports = router;
