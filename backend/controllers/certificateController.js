const { generateCertificatePDF } = require('../utils/certificateGenerator');

function validateCertificatePayload(body) {
  const errors = [];
  const { name, regNo, startDate, endDate, domain, department, keySkills } = body;

  if (!name || typeof name !== 'string' || name.trim() === '') {
    errors.push('name must be a non-empty string.');
  }

  if (!regNo || typeof regNo !== 'string' || regNo.trim() === '') {
    errors.push('regNo must be a non-empty string.');
  }

  let start, end;
  if (!startDate || isNaN(Date.parse(startDate))) {
    errors.push('startDate must be a valid date string (e.g. YYYY-MM-DD).');
  } else {
    start = new Date(startDate);
  }

  if (!endDate || isNaN(Date.parse(endDate))) {
    errors.push('endDate must be a valid date string (e.g. YYYY-MM-DD).');
  } else {
    end = new Date(endDate);
  }

  if (start && end && start > end) {
    errors.push('startDate cannot be after endDate.');
  }

  if (!domain || typeof domain !== 'string' || domain.trim() === '') {
    errors.push('domain must be a non-empty string.');
  }

  if (!department || typeof department !== 'string' || department.trim() === '') {
    errors.push('department must be a non-empty string.');
  }

  if (!keySkills || typeof keySkills !== 'string' || keySkills.trim() === '') {
    errors.push('keySkills must be a non-empty string.');
  }

  return errors;
}

async function generateCertificate(req, res) {
  const errors = validateCertificatePayload(req.body);
  if (errors.length > 0) {
    return res.status(400).json({
      error: 'Validation failed',
      details: errors
    });
  }

  const { name, regNo, startDate, endDate, domain, department, keySkills } = req.body;
  const safeName = name.replace(/[^a-zA-Z0-9_-]/g, '_');
  const filename = `${safeName}_Internship_Certificate.pdf`;

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${filename}"`);

  try {
    const issueDate = new Date();
    await generateCertificatePDF({
      name,
      regNo,
      startDate,
      endDate,
      issueDate,
      domain,
      department,
      keySkills
    }, res);
  } catch (error) {
    console.error('Error generating PDF:', error);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Failed to generate certificate PDF' });
    }
  }
}

module.exports = {
  generateCertificate
};
