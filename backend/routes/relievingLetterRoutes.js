const express = require('express');
const router = express.Router();
const {
  generateRelievingLetter,
  generateBulkRelievingLetters,
} = require('../controllers/relievingLetterController');

router.post('/generate', generateRelievingLetter);
router.post('/bulk-generate', generateBulkRelievingLetters);

module.exports = router;