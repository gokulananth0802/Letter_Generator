const { generateExperienceLetterBuffer } = require('../utils/experienceLetterGenerator');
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
  const designation = row.designation !== undefined && row.designation !== null ? String(row.designation).trim() : '';

  let joiningDate = row.joiningDate;
  if (joiningDate instanceof Date) {
    joiningDate = formatDateToString(joiningDate);
  } else if (joiningDate !== undefined && joiningDate !== null) {
    joiningDate = String(joiningDate).trim();
  } else {
    joiningDate = '';
  }

  let leavingDate = row.leavingDate;
  if (leavingDate instanceof Date) {
    leavingDate = formatDateToString(leavingDate);
  } else if (leavingDate !== undefined && leavingDate !== null) {
    leavingDate = String(leavingDate).trim();
  } else {
    leavingDate = '';
  }

  return { employeeName, designation, joiningDate, leavingDate };
}

function validateExperiencePayload(body) {
  const errors = [];
  const { employeeName, designation, joiningDate, leavingDate } = body;

  if (!employeeName || typeof employeeName !== 'string' || employeeName.trim() === '') {
    errors.push('employeeName must be a non-empty string.');
  }
  if (!designation || typeof designation !== 'string' || designation.trim() === '') {
    errors.push('designation must be a non-empty string.');
  }

  const start = parseDateToUTC(joiningDate);
  if (!joiningDate || !start) {
    errors.push('joiningDate must be a valid date string.');
  }

  const end = parseDateToUTC(leavingDate);
  if (!leavingDate || !end) {
    errors.push('leavingDate must be a valid date string.');
  }

  if (start && end && start > end) {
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
    const buffer = await generateExperienceLetterBuffer({ employeeName, designation, joiningDate, leavingDate });
    res.send(buffer);
  } catch (error) {
    console.error('Error generating experience letter PDF:', error);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Failed to generate experience letter PDF' });
    }
  }
}

async function generateBulkExperienceLetters(req, res) {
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
    const rowErrors = validateExperiencePayload(sanitized);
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

    const pdfBufferPromises = validatedEmployees.map(async (employee) => {
      const pdfBuffer = await generateExperienceLetterBuffer({
        employeeName: employee.employeeName,
        designation: employee.designation,
        joiningDate: employee.joiningDate,
        leavingDate: employee.leavingDate
      });
      const safeName = employee.employeeName.replace(/[^a-zA-Z0-9_-]/g, '_');
      const filename = `${safeName}_Experience_Letter.pdf`;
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
    res.setHeader('Content-Disposition', 'attachment; filename="Experience_Letters.zip"');
    res.send(zipBuffer);
  } catch (error) {
    console.error('Error generating bulk experience letters:', error);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Failed to generate bulk experience letters.' });
    }
  }
}

module.exports = {
  generateExperienceLetter,
  generateBulkExperienceLetters
};