const express = require('express');
const router = express.Router();

const {
  generateRelievingLetter,
} = require('../controllers/relievingLetterController');

router.post('/generate', generateRelievingLetter);

module.exports = router;