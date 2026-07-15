const { generateRelievingLetterPDF } = require('../utils/relievingLetterGenerator');

function validateRelievingPayload(body) {
  const errors = [];

  const {
    employeeName,
    address,
    designation,
    resignationDate,
    relievingDate,
  } = body;

  if (!employeeName || typeof employeeName !== 'string' || employeeName.trim() === '') {
    errors.push('employeeName must be a non-empty string.');
  }

  if (!address || typeof address !== 'string' || address.trim() === '') {
    errors.push('address must be a non-empty string.');
  }

  if (!designation || typeof designation !== 'string' || designation.trim() === '') {
    errors.push('designation must be a non-empty string.');
  }

  if (!resignationDate || isNaN(Date.parse(resignationDate))) {
    errors.push('resignationDate must be a valid date string.');
  }

  if (!relievingDate || isNaN(Date.parse(relievingDate))) {
    errors.push('relievingDate must be a valid date string.');
  }

  if (
    resignationDate &&
    relievingDate &&
    new Date(resignationDate) > new Date(relievingDate)
  ) {
    errors.push('resignationDate cannot be after relievingDate.');
  }

  return errors;
}

async function generateRelievingLetter(req, res) {
  const errors = validateRelievingPayload(req.body);

  if (errors.length > 0) {
    return res.status(400).json({
      error: 'Validation failed',
      details: errors,
    });
  }

  const {
    employeeName,
    address,
    designation,
    resignationDate,
    relievingDate,
  } = req.body;

  const safeName = employeeName.replace(/[^a-zA-Z0-9_-]/g, '_');

  const filename = `${safeName}_Relieving_Letter.pdf`;

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `inline; filename="${filename}"`
  );

  try {
    await generateRelievingLetterPDF(
      {
        employeeName,
        address,
        designation,
        resignationDate,
        relievingDate,
      },
      res
    );
  } catch (error) {
    console.error('Error generating relieving letter PDF:', error);

    if (!res.headersSent) {
      res.status(500).json({
        error: 'Failed to generate relieving letter PDF',
      });
    }
  }
}

module.exports = {
  generateRelievingLetter,
};