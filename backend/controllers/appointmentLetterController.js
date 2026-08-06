const { generateAppointmentLetterBuffer } = require('../utils/appointmentLetterGenerator');
const JSZip = require('jszip');

function formatDateToString(d) {
  if (!(d instanceof Date) || isNaN(d.getTime())) return '';
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseDateToUTC(dateStr) {
  if (!dateStr) return null;
  if (typeof dateStr === 'string') {
    const trimmed = dateStr.trim();
    const isoMatch = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
    if (isoMatch) {
      return new Date(Date.UTC(+isoMatch[1], +isoMatch[2] - 1, +isoMatch[3]));
    }
    const dmyMatch = trimmed.match(/^(\d{1,2})[-/\.](\d{1,2})[-/\.](\d{4})/);
    if (dmyMatch) {
      return new Date(Date.UTC(+dmyMatch[3], +dmyMatch[2] - 1, +dmyMatch[1]));
    }
  }
  const d = new Date(dateStr);
  return isNaN(d.getTime()) ? null : d;
}

function sanitizeRow(row) {
  const employeeName = row.employeeName !== undefined && row.employeeName !== null ? String(row.employeeName).trim() : '';
  const employeeAddress = row.employeeAddress !== undefined && row.employeeAddress !== null ? String(row.employeeAddress).trim() : '';
  const employeeId = row.employeeId !== undefined && row.employeeId !== null ? String(row.employeeId).trim() : '';
  const position = row.position !== undefined && row.position !== null ? String(row.position).trim() : '';
  const department = row.department !== undefined && row.department !== null ? String(row.department).trim() : '';

  let date = row.date;
  if (date instanceof Date) {
    date = formatDateToString(date);
  } else if (date !== undefined && date !== null) {
    date = String(date).trim();
  } else {
    date = '';
  }

  let startDate = row.startDate;
  if (startDate instanceof Date) {
    startDate = formatDateToString(startDate);
  } else if (startDate !== undefined && startDate !== null) {
    startDate = String(startDate).trim();
  } else {
    startDate = '';
  }

  const salaryAmount = row.salaryAmount !== undefined && row.salaryAmount !== null ? String(row.salaryAmount).trim() : '';
  const salaryInWords = row.salaryInWords !== undefined && row.salaryInWords !== null ? String(row.salaryInWords).trim() : '';

  return { employeeName, employeeAddress, employeeId, position, department, date, startDate, salaryAmount, salaryInWords };
}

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
  if (date && !parseDateToUTC(date)) {
    errors.push('date must be a valid date string (e.g. YYYY-MM-DD).');
  }
  if (!startDate || !parseDateToUTC(startDate)) {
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
    const buffer = await generateAppointmentLetterBuffer({
      employeeName,
      employeeAddress,
      employeeId,
      position,
      date: date || new Date(),
      startDate,
      salaryAmount,
      salaryInWords
    });
    res.send(buffer);
  } catch (error) {
    console.error('Error generating appointment letter PDF:', error);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Failed to generate appointment letter PDF' });
    }
  }
}

async function generateBulkAppointmentLetters(req, res) {
  const employees = Array.isArray(req.body) ? req.body : req.body.employees;
  if (!employees || !Array.isArray(employees) || employees.length === 0) {
    return res.status(400).json({
      error: 'Validation failed',
      details: ['Request body must contain a non-empty array of employees.']
    });
  }

  const validatedEmployees = [];
  const allErrors = [];

  employees.forEach((row, index) => {
    const sanitized = sanitizeRow(row);
    const rowErrors = validateAppointmentPayload(sanitized);
    if (rowErrors.length > 0) {
      const rowNum = index + 1;
      const employeeLabel = sanitized.employeeName ? `"${sanitized.employeeName}"` : `Row ${rowNum}`;
      allErrors.push(`Row ${rowNum} (${employeeLabel}): ${rowErrors.join(' ')}`);
    } else {
      validatedEmployees.push(sanitized);
    }
  });

  if (allErrors.length > 0) {
    return res.status(400).json({
      error: 'Validation failed',
      details: allErrors
    });
  }

  try {
    const zip = new JSZip();

    const pdfBufferPromises = validatedEmployees.map(async (emp) => {
      const pdfBuffer = await generateAppointmentLetterBuffer({
        employeeName: emp.employeeName,
        employeeAddress: emp.employeeAddress,
        employeeId: emp.employeeId,
        position: emp.position,
        date: emp.date || new Date(),
        startDate: emp.startDate,
        salaryAmount: emp.salaryAmount,
        salaryInWords: emp.salaryInWords
      });
      const safeName = emp.employeeName.replace(/[^a-zA-Z0-9_-]/g, '_');
      const filename = `${safeName}_Appointment_Letter.pdf`;
      return { pdfBuffer, filename };
    });

    const pdfResults = await Promise.all(pdfBufferPromises);

    for (const result of pdfResults) {
      zip.file(result.filename, result.pdfBuffer);
    }

    const zipBuffer = await zip.generateAsync({
      type: 'nodebuffer',
      compression: 'DEFLATE',
      compressionOptions: { level: 9 }
    });

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="Appointment_Letters.zip"');
    res.send(zipBuffer);
  } catch (error) {
    console.error('Error generating bulk appointment letters:', error);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Failed to generate bulk appointment letters.' });
    }
  }
}

module.exports = {
  generateAppointmentLetter,
  generateBulkAppointmentLetters
};