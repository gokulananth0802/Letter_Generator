const { generateAppointmentLetterPDF } = require('../utils/appointmentLetterGenerator');

function validateAppointmentPayload(body) {
  const errors = [];
  const { employeeName, employeeAddress, employeeId, position, date, startDate, salaryAmount, salaryInWords } = body;

  if (!employeeName || typeof employeeName !== 'string' || employeeName.trim() === '') {
    errors.push('employeeName must be a non-empty string.');
  }

  if (!employeeAddress || typeof employeeAddress !== 'string' || employeeAddress.trim() === '') {
    errors.push('employeeAddress must be a non-empty string.');
  }

  if (!employeeId || typeof employeeId !== 'string' || employeeId.trim() === '') {
    errors.push('employeeId must be a non-empty string.');
  }

  if (!position || typeof position !== 'string' || position.trim() === '') {
    errors.push('position must be a non-empty string.');
  }

  if (date && isNaN(Date.parse(date))) {
    errors.push('date must be a valid date string (e.g. YYYY-MM-DD).');
  }

  if (!startDate || isNaN(Date.parse(startDate))) {
    errors.push('startDate must be a valid date string (e.g. YYYY-MM-DD).');
  }

  if (!salaryAmount || typeof salaryAmount !== 'string' || salaryAmount.trim() === '') {
    errors.push('salaryAmount must be a non-empty string.');
  }

  if (!salaryInWords || typeof salaryInWords !== 'string' || salaryInWords.trim() === '') {
    errors.push('salaryInWords must be a non-empty string.');
  }

  return errors;
}

async function generateAppointmentLetter(req, res) {
  const errors = validateAppointmentPayload(req.body);
  if (errors.length > 0) {
    return res.status(400).json({
      error: 'Validation failed',
      details: errors
    });
  }

  const { employeeName, employeeAddress, employeeId, position, date, startDate, salaryAmount, salaryInWords } = req.body;
  const safeName = employeeName.replace(/[^a-zA-Z0-9_-]/g, '_');
  const filename = `${safeName}_Appointment_Letter.pdf`;

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${filename}"`);

  try {
    await generateAppointmentLetterPDF({
      employeeName,
      employeeAddress,
      employeeId,
      position,
      date: date || new Date(),
      startDate,
      salaryAmount,
      salaryInWords
    }, res);
  } catch (error) {
    console.error('Error generating appointment letter PDF:', error);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Failed to generate appointment letter PDF' });
    }
  }
}

module.exports = {
  generateAppointmentLetter
};
