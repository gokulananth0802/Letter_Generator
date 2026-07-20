const express = require('express');
const router = express.Router();
const { 
  generateExperienceLetter, 
  generateBulkExperienceLetters 
} = require('../controllers/experienceLetterController');

router.post('/generate', generateExperienceLetter);
router.post('/bulk-generate', generateBulkExperienceLetters);

module.exports = router;