const { generateCertificatePDF, generateCertificateBuffer } = require('../utils/certificateGenerator');
const { ZipArchive } = require('archiver');

function formatDateToString(d) {
  if (!(d instanceof Date) || isNaN(d.getTime())) return '';
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function sanitizeRow(row) {
  const name = row.name !== undefined && row.name !== null ? String(row.name).trim() : '';
  const regNo = row.regNo !== undefined && row.regNo !== null ? String(row.regNo).trim() : '';
  
  let startDate = row.startDate;
  if (startDate instanceof Date) {
    startDate = formatDateToString(startDate);
  } else if (startDate !== undefined && startDate !== null) {
    startDate = String(startDate).trim();
  } else {
    startDate = '';
  }

  let endDate = row.endDate;
  if (endDate instanceof Date) {
    endDate = formatDateToString(endDate);
  } else if (endDate !== undefined && endDate !== null) {
    endDate = String(endDate).trim();
  } else {
    endDate = '';
  }

  const domain = row.domain !== undefined && row.domain !== null ? String(row.domain).trim() : '';
  const department = row.department !== undefined && row.department !== null ? String(row.department).trim() : '';
  const keySkills = row.keySkills !== undefined && row.keySkills !== null ? String(row.keySkills).trim() : '';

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
    const archive = new ZipArchive({ zlib: { level: 9 } });

    archive.on('error', (err) => {
      console.error('Archiver error:', err);
      if (!res.headersSent) {
        res.status(500).json({ error: 'Failed to generate ZIP archive.' });
      }
    });

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="Internship_Certificates.zip"');
    archive.pipe(res);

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
      archive.append(result.pdfBuffer, { name: result.filename });
    }

    await archive.finalize();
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
