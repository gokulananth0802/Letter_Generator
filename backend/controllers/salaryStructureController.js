const { generateSalaryStructurePDF } = require('../utils/salaryStructureGenerator');

function validateSalaryStructurePayload(body) {
  const errors = [];
  const { employeeName, employeeId, employeeAddress, basicSalary } = body;

  if (!employeeName || typeof employeeName !== 'string' || employeeName.trim() === '') {
    errors.push('employeeName must be a non-empty string.');
  }
  if (!employeeId || typeof employeeId !== 'string' || employeeId.trim() === '') {
    errors.push('employeeId must be a non-empty string.');
  }
  if (!employeeAddress || typeof employeeAddress !== 'string' || employeeAddress.trim() === '') {
    errors.push('employeeAddress must be a non-empty string.');
  }
  if (!basicSalary || isNaN(Number(basicSalary)) || Number(basicSalary) <= 0) {
    errors.push('basicSalary must be a positive number.');
  }

  return errors;
}

async function generateSalaryStructure(req, res) {
  const errors = validateSalaryStructurePayload(req.body);
  if (errors.length > 0) {
    return res.status(400).json({ error: 'Validation failed', details: errors });
  }

  const { employeeName, employeeId, employeeAddress, basicSalary } = req.body;
  const safeName = employeeName.replace(/[^a-zA-Z0-9_-]/g, '_');
  const filename = `${safeName}_Salary_Structure.pdf`;

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${filename}"`);

  try {
    await generateSalaryStructurePDF({ employeeName, employeeId, employeeAddress, basicSalary: Number(basicSalary) }, res);
  } catch (error) {
    console.error('Error generating salary structure PDF:', error);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Failed to generate salary structure PDF' });
    }
  }
}

module.exports = {
  generateSalaryStructure
};
