const { generateCertificatePDF, generateCertificateBuffer } = require('../utils/certificateGenerator');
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

function getRowValue(row, keys) {
  for (const k of keys) {
    if (row[k] !== undefined && row[k] !== null) return row[k];
  }
  return '';
}

function sanitizeRow(row) {
  const rawName = getRowValue(row, ['name', 'Name', 'Student Name', 'studentName']);
  const name = rawName !== '' ? String(rawName).trim() : '';

  const rawRegNo = getRowValue(row, ['regNo', 'Reg No', 'reg_no', 'Registration Number', 'RegNo', 'regno']);
  const regNo = rawRegNo !== '' ? String(rawRegNo).trim() : '';

  let rawStartDate = getRowValue(row, ['startDate', 'Start Date', 'start_date', 'fromDate', 'From Date', 'from']);
  let startDate = '';
  if (rawStartDate instanceof Date) {
    startDate = formatDateToString(rawStartDate);
  } else if (rawStartDate !== undefined && rawStartDate !== null && String(rawStartDate).trim() !== '') {
    startDate = String(rawStartDate).trim();
  }

  let rawEndDate = getRowValue(row, ['endDate', 'End Date', 'end_date', 'toDate', 'To Date', 'to']);
  let endDate = '';
  if (rawEndDate instanceof Date) {
    endDate = formatDateToString(rawEndDate);
  } else if (rawEndDate !== undefined && rawEndDate !== null && String(rawEndDate).trim() !== '') {
    endDate = String(rawEndDate).trim();
  }

  const rawDomain = getRowValue(row, ['domain', 'Domain', 'Domain Name', 'domainName']);
  const domain = rawDomain !== '' ? String(rawDomain).trim() : '';

  const rawDept = getRowValue(row, ['department', 'Department', 'dept', 'Dept']);
  const department = rawDept !== '' ? String(rawDept).trim() : '';

  const rawSkills = getRowValue(row, ['keySkills', 'Key Skills', 'key_skills', 'skills', 'Skills']);
  const keySkills = rawSkills !== '' ? String(rawSkills).trim() : '';

  return { name, regNo, startDate, endDate, domain, department, keySkills };
}

function validateCertificatePayload(body) {
  const errors = [];
  const { name, regNo, startDate, endDate, domain, department, keySkills } = body;

  if (!name || typeof name !== 'string' || name.trim() === '') {
    errors.push('name must be a non-empty string.');
  }

  if (!regNo || typeof regNo !== 'string' || regNo.trim() === '') {
    errors.push('regNo must be a non-empty string.');
  }

  const start = parseDateToUTC(startDate);
  if (!startDate || !start) {
    errors.push('startDate must be a valid date string (e.g. YYYY-MM-DD or DD/MM/YYYY).');
  }

  const end = parseDateToUTC(endDate);
  if (!endDate || !end) {
    errors.push('endDate must be a valid date string (e.g. YYYY-MM-DD or DD/MM/YYYY).');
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
    const buffer = await generateCertificateBuffer({
      name,
      regNo,
      startDate,
      endDate,
      issueDate,
      domain,
      department,
      keySkills
    });
    res.send(buffer);
  } catch (error) {
    console.error('Error generating PDF:', error);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Failed to generate certificate PDF' });
    }
  }
}

async function generateBulkCertificates(req, res) {
  const students = Array.isArray(req.body) ? req.body : req.body.students;

  if (!students || !Array.isArray(students) || students.length === 0) {
    return res.status(400).json({
      error: 'Validation failed',
      details: ['Request body must contain a non-empty array of students.']
    });
  }

  const validatedStudents = [];
  const allErrors = [];

  students.forEach((row, index) => {
    const sanitized = sanitizeRow(row);
    const rowErrors = validateCertificatePayload(sanitized);
    if (rowErrors.length > 0) {
      const rowNum = index + 1;
      const studentLabel = sanitized.name ? `"${sanitized.name}"` : `Row ${rowNum}`;
      allErrors.push(`Row ${rowNum} (${studentLabel}): ${rowErrors.join(' ')}`);
    } else {
      validatedStudents.push(sanitized);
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
    const issueDate = new Date();

    const pdfBufferPromises = validatedStudents.map(async (student) => {
      const pdfBuffer = await generateCertificateBuffer({
        name: student.name,
        regNo: student.regNo,
        startDate: student.startDate,
        endDate: student.endDate,
        issueDate,
        domain: student.domain,
        department: student.department,
        keySkills: student.keySkills
      });

      const safeName = student.name.replace(/[^a-zA-Z0-9_-]/g, '_');
      const filename = `${safeName}_Internship_Certificate.pdf`;
      return { pdfBuffer, filename };
    });

    const pdfResults = await Promise.all(pdfBufferPromises);

    for (const result of pdfResults) {
      zip.file(result.filename, result.pdfBuffer);
    }

    const zipBuffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 9 } });

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="Internship_Certificates.zip"');
    res.send(zipBuffer);
  } catch (error) {
    console.error('Error generating bulk certificates:', error);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Failed to generate bulk certificates.' });
    }
  }
}

module.exports = {
  generateCertificate,
  generateBulkCertificates
};
