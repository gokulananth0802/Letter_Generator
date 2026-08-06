const { generateRelievingLetterBuffer } = require('../utils/relievingLetterGenerator');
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
  const designation = row.designation !== undefined && row.designation !== null ? String(row.designation).trim() : '';
  
  let dateOfJoining = row.dateOfJoining;
  if (dateOfJoining instanceof Date) {
    dateOfJoining = formatDateToString(dateOfJoining);
  } else if (dateOfJoining !== undefined && dateOfJoining !== null) {
    dateOfJoining = String(dateOfJoining).trim();
  } else {
    dateOfJoining = '';
  }

  let letterDate = row.letterDate;
  if (letterDate instanceof Date) {
    letterDate = formatDateToString(letterDate);
  } else if (letterDate !== undefined && letterDate !== null) {
    letterDate = String(letterDate).trim();
  } else {
    letterDate = '';
  }

  let lastWorkingDate = row.lastWorkingDate;
  if (lastWorkingDate instanceof Date) {
    lastWorkingDate = formatDateToString(lastWorkingDate);
  } else if (lastWorkingDate !== undefined && lastWorkingDate !== null) {
    lastWorkingDate = String(lastWorkingDate).trim();
  } else {
    lastWorkingDate = '';
  }

  const reasonForSeparation = row.reasonForSeparation !== undefined && row.reasonForSeparation !== null ? String(row.reasonForSeparation).trim() : '';

  return { 
    employeeName, 
    employeeAddress, 
    employeeId, 
    designation, 
    dateOfJoining, 
    letterDate, 
    lastWorkingDate, 
    reasonForSeparation 
  };
}

function validateRelievingPayload(body) {
  const errors = [];
  const {
    employeeName,
    employeeAddress,
    employeeId,
    designation,
    dateOfJoining,
    letterDate,
    lastWorkingDate,
    reasonForSeparation,
  } = body;

  if (!employeeName || typeof employeeName !== 'string' || employeeName.trim() === '') {
    errors.push('employeeName must be a non-empty string.');
  }
  if (!employeeAddress || typeof employeeAddress !== 'string' || employeeAddress.trim() === '') {
    errors.push('employeeAddress must be a non-empty string.');
  }
  if (!employeeId || typeof employeeId !== 'string' || employeeId.trim() === '') {
    errors.push('employeeId must be a non-empty string.');
  }
  if (!designation || typeof designation !== 'string' || designation.trim() === '') {
    errors.push('designation must be a non-empty string.');
  }
  const joining = parseDateToUTC(dateOfJoining);
  if (!dateOfJoining || !joining) {
    errors.push('dateOfJoining must be a valid date string.');
  }
  const letter = parseDateToUTC(letterDate);
  if (!letterDate || !letter) {
    errors.push('letterDate must be a valid date string.');
  }
  const lastWorking = parseDateToUTC(lastWorkingDate);
  if (!lastWorkingDate || !lastWorking) {
    errors.push('lastWorkingDate must be a valid date string.');
  }
  if (
    letter &&
    lastWorking &&
    letter > lastWorking
  ) {
    errors.push('letterDate cannot be after lastWorkingDate.');
  }
  if (!reasonForSeparation || typeof reasonForSeparation !== 'string' || reasonForSeparation.trim() === '') {
    errors.push('reasonForSeparation must be a non-empty string.');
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
    employeeAddress,
    employeeId,
    designation,
    dateOfJoining,
    letterDate,
    lastWorkingDate,
    reasonForSeparation,
  } = req.body;

  const safeName = employeeName.replace(/[^a-zA-Z0-9_-]/g, '_');
  const filename = `${safeName}_Relieving_Letter.pdf`;

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${filename}"`);

  try {
    const buffer = await generateRelievingLetterBuffer({
      employeeName,
      employeeAddress,
      employeeId,
      designation,
      dateOfJoining,
      letterDate,
      lastWorkingDate,
      reasonForSeparation,
    });
    res.send(buffer);
  } catch (error) {
    console.error('Error generating relieving letter PDF:', error);
    if (!res.headersSent) {
      res.status(500).json({
        error: 'Failed to generate relieving letter PDF',
      });
    }
  }
}

async function generateBulkRelievingLetters(req, res) {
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
    const rowErrors = validateRelievingPayload(sanitized);
    if (rowErrors.length > 0) {
      const rowNum = index + 1;
      const empLabel = sanitized.employeeName ? `"${sanitized.employeeName}"` : `Row ${rowNum}`;
      allErrors.push(`Row ${rowNum} (${empLabel}): ${rowErrors.join(' ')}`);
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
      const pdfBuffer = await generateRelievingLetterBuffer({
        employeeName: employee.employeeName,
        employeeAddress: employee.employeeAddress,
        employeeId: employee.employeeId,
        designation: employee.designation,
        dateOfJoining: employee.dateOfJoining,
        letterDate: employee.letterDate,
        lastWorkingDate: employee.lastWorkingDate,
        reasonForSeparation: employee.reasonForSeparation
      });
      const safeName = employee.employeeName.replace(/[^a-zA-Z0-9_-]/g, '_');
      const filename = `${safeName}_Relieving_Letter.pdf`;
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
    res.setHeader('Content-Disposition', 'attachment; filename="Relieving_Letters.zip"');
    res.send(zipBuffer);
  } catch (error) {
    console.error('Error generating bulk relieving letters:', error);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Failed to generate bulk relieving letters.' });
    }
  }
}

module.exports = {
  generateRelievingLetter,
  generateBulkRelievingLetters
};