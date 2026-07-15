const express = require('express');
const router = express.Router();
const { generateSalaryStructure } = require('../controllers/salaryStructureController');

router.post('/generate', generateSalaryStructure);

module.exports = router;
