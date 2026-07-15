const { generateExperienceLetterPDF } = require('../utils/experienceLetterGenerator');

function validateExperiencePayload(body) {
  const errors = [];
  const { employeeName, designation, joiningDate, leavingDate } = body;

  if (!employeeName || typeof employeeName !== 'string' || employeeName.trim() === '') {
    errors.push('employeeName must be a non-empty string.');
  }
  if (!designation || typeof designation !== 'string' || designation.trim() === '') {
    errors.push('designation must be a non-empty string.');
  }
  if (!joiningDate || isNaN(Date.parse(joiningDate))) {
    errors.push('joiningDate must be a valid date string.');
  }
  if (!leavingDate || isNaN(Date.parse(leavingDate))) {
    errors.push('leavingDate must be a valid date string.');
  }
  if (joiningDate && leavingDate && new Date(joiningDate) > new Date(leavingDate)) {
    errors.push('joiningDate cannot be after leavingDate.');
  }

  return errors;
}

async function generateExperienceLetter(req, res) {
  const errors = validateExperiencePayload(req.body);
  if (errors.length > 0) {
    return res.status(400).json({ error: 'Validation failed', details: errors });
  }

  const { employeeName, designation, joiningDate, leavingDate } = req.body;
  const safeName = employeeName.replace(/[^a-zA-Z0-9_-]/g, '_');
  const filename = `${safeName}_Experience_Letter.pdf`;

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${filename}"`);

  try {
    await generateExperienceLetterPDF({ employeeName, designation, joiningDate, leavingDate }, res);
  } catch (error) {
    console.error('Error generating experience letter PDF:', error);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Failed to generate experience letter PDF' });
    }
  }
}

module.exports = {
  generateExperienceLetter
};
