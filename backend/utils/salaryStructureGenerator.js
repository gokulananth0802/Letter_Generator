const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

function convertNumberToWords(amount) {
  const words = {
    0: '', 1: 'One', 2: 'Two', 3: 'Three', 4: 'Four', 5: 'Five', 6: 'Six', 7: 'Seven', 8: 'Eight', 9: 'Nine',
    10: 'Ten', 11: 'Eleven', 12: 'Twelve', 13: 'Thirteen', 14: 'Fourteen', 15: 'Fifteen', 16: 'Sixteen',
    17: 'Seventeen', 18: 'Eighteen', 19: 'Nineteen', 20: 'Twenty', 30: 'Thirty', 40: 'Forty', 50: 'Fifty',
    60: 'Sixty', 70: 'Seventy', 80: 'Eighty', 90: 'Ninety'
  };

  if (amount === 0) return 'Zero';

  function convertLessThanOneThousand(number) {
    let remainder = number;
    let word = '';

    if (remainder >= 100) {
      word += words[Math.floor(remainder / 100)] + ' Hundred ';
      remainder %= 100;
    }

    if (remainder > 0) {
      if (remainder < 20) {
        word += words[remainder];
      } else {
        word += words[Math.floor(remainder / 10) * 10];
        if (remainder % 10 > 0) {
          word += '-' + words[remainder % 10];
        }
      }
    }
    return word.trim();
  }

  let remainder = Math.round(amount);
  let result = '';

  // Crores (10,00,00,000)
  if (remainder >= 10000000) {
    result += convertLessThanOneThousand(Math.floor(remainder / 10000000)) + ' Crore ';
    remainder %= 10000000;
  }

  // Lakhs (1,00,000)
  if (remainder >= 100000) {
    result += convertLessThanOneThousand(Math.floor(remainder / 100000)) + ' Lakh ';
    remainder %= 100000;
  }

  // Thousands (1,000)
  if (remainder >= 1000) {
    result += convertLessThanOneThousand(Math.floor(remainder / 1000)) + ' Thousand ';
    remainder %= 1000;
  }

  // Hundreds & Tens
  if (remainder > 0) {
    result += convertLessThanOneThousand(remainder);
  }

  return result.trim() + ' Only';
}

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN_LEFT = 50;
const MARGIN_RIGHT = 50;
const TEXT_WIDTH = PAGE_W - MARGIN_LEFT - MARGIN_RIGHT;

// Table layout constants
const TABLE_X = MARGIN_LEFT;
const TABLE_W = TEXT_WIDTH;
const COL_PARTICULARS_W = TABLE_W - 160;
const COL_MONTH_W = 80;
const COL_ANNUM_W = 80;

/**
 * Draw a table row with 3 columns.
 * @param {boolean} bold - Use bold font
 * @param {boolean} header - Is header row (centered text, shaded bg)
 */
function drawRow(doc, y, rowH, label, perMonth, perAnnum, { bold = false, header = false, sectionHeader = false } = {}) {
  const font = bold ? 'Times-New-Roman-Bold' : 'Times-New-Roman';
  const fontSize = header ? 10 : 9;

  // Background for header rows
  if (header) {
    doc.save().rect(TABLE_X, y, TABLE_W, rowH).fill('#F0F0F0').restore();
  }

  // Stroke borders (Both horizontal and vertical)
  doc.save().lineWidth(0.5).strokeColor('#333333');

  // Draw horizontal borders for this row (top and bottom)
  doc.moveTo(TABLE_X, y).lineTo(TABLE_X + TABLE_W, y).stroke();
  doc.moveTo(TABLE_X, y + rowH).lineTo(TABLE_X + TABLE_W, y + rowH).stroke();

  const colMonthX = TABLE_X + COL_PARTICULARS_W;
  const colAnnumX = colMonthX + COL_MONTH_W;

  if (!sectionHeader) {
    doc.moveTo(TABLE_X, y).lineTo(TABLE_X, y + rowH).stroke();
    doc.moveTo(colMonthX, y).lineTo(colMonthX, y + rowH).stroke();
    doc.moveTo(colAnnumX, y).lineTo(colAnnumX, y + rowH).stroke();
    doc.moveTo(TABLE_X + TABLE_W, y).lineTo(TABLE_X + TABLE_W, y + rowH).stroke();
  } else {
    doc.moveTo(TABLE_X, y).lineTo(TABLE_X, y + rowH).stroke();
    doc.moveTo(TABLE_X + TABLE_W, y).lineTo(TABLE_X + TABLE_W, y + rowH).stroke();
  }
  doc.restore();

  const textY = y + (rowH - fontSize) / 2;
  doc.font(font).fontSize(fontSize).fillColor('black');

  if (sectionHeader) {
    // Span entire row
    doc.text(label, TABLE_X + 5, textY, { width: TABLE_W - 10 });
  } else {
    // Col 1: Particulars
    const align1 = header ? 'center' : 'left';
    doc.text(label, TABLE_X + 5, textY, { width: COL_PARTICULARS_W - 10, align: align1 });

    // Col 2: Per Month
    if (perMonth !== undefined && perMonth !== null) {
      doc.text(String(perMonth), colMonthX + 5, textY, { width: COL_MONTH_W - 10, align: header ? 'center' : 'right' });
    }

    // Col 3: Per Annum
    if (perAnnum !== undefined && perAnnum !== null) {
      doc.text(String(perAnnum), colAnnumX + 5, textY, { width: COL_ANNUM_W - 10, align: header ? 'center' : 'right' });
    }
  }
}

/**
 * Format number with Indian comma notation (e.g. 3,38,400)
 */
function formatINR(num) {
  if (num === 0) return '0';
  if (!num && num !== 0) return '-';
  const str = Math.round(num).toString();
  // Indian notation: last 3, then groups of 2
  let lastThree = str.substring(str.length - 3);
  const remaining = str.substring(0, str.length - 3);
  if (remaining !== '') {
    lastThree = ',' + lastThree;
  }
  return remaining.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + lastThree;
}

/**
 * Generates a Salary Structure PDF.
 *
 * @param {Object} details
 * @param {string} details.employeeName
 * @param {string} details.employeeId
 * @param {string} details.employeeAddress
 * @param {number} details.basicSalary - Monthly basic salary
 * @param {WritableStream} outputStream
 * @returns {Promise<void>}
 */
function generateSalaryStructurePDF(details, outputStream) {
  const { employeeName, employeeId, employeeAddress, basicSalary } = details;

  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ size: 'A4', margin: 0 });

      // Register Times New Roman fonts
      doc.registerFont('Times-New-Roman', path.join(__dirname, '..', 'assets', 'fonts', 'times.ttf'));
      doc.registerFont('Times-New-Roman-Bold', path.join(__dirname, '..', 'assets', 'fonts', 'timesbd.ttf'));

      doc.on('error', (err) => reject(err));
      outputStream.on('error', (err) => reject(err));
      outputStream.on('finish', () => resolve());

      doc.pipe(outputStream);

      const watermarkPath = path.join(__dirname, '..', 'assets', 'logo_watermark.png');
      const signaturePath = path.join(__dirname, '..', 'assets', 'signature.jpg');

      // Draw background watermark
      if (fs.existsSync(watermarkPath)) {
        const watermarkBuffer = fs.readFileSync(watermarkPath);
        const watermarkImg = doc.openImage(watermarkBuffer);
        doc.save();
        doc.opacity(0.15);
        const wmWidth = 600;
        const wmX = (PAGE_W - wmWidth) / 2;
        const wmY = (PAGE_H - (wmWidth * (watermarkImg.height / watermarkImg.width))) / 2;
        doc.image(watermarkImg, wmX, wmY, { width: wmWidth });
        doc.restore();
      }

      const annualPackage = Number(basicSalary) || 0;

      // --- Annual calculations ---
      const basicAnnual = 0.50 * annualPackage;
      const daAnnual = 0.10 * annualPackage;
      const hraAnnual = 0.25 * annualPackage;
      const conveyanceAnnual = 1600 * 12; // 19200
      const medicalAnnual = 0; // Leave blank
      const specialAnnual = annualPackage - (basicAnnual + daAnnual + hraAnnual);
      const grossAnnual = basicAnnual + daAnnual + hraAnnual + conveyanceAnnual + specialAnnual;

      const pfEmpAnnual = 1600 * 12; // 19200
      const esiEmpAnnual = 0;
      const totalEmpDeductAnnual = pfEmpAnnual + esiEmpAnnual;

      const takeHomeAnnual = grossAnnual - totalEmpDeductAnnual;

      const pfErAnnual = 1600 * 12; // 19200
      const esiErAnnual = 0;
      const totalErContribAnnual = pfErAnnual + esiErAnnual;

      const ctcAnnual = grossAnnual + totalErContribAnnual;

      // --- Per Month calculations (Divided by 12) ---
      const basic = basicAnnual / 12;
      const da = daAnnual / 12;
      const hra = hraAnnual / 12;
      const conveyance = conveyanceAnnual / 12; // 1600
      const medical = 0;
      const specialAllowance = specialAnnual / 12;
      const grossMonth = grossAnnual / 12;

      const pfEmployee = pfEmpAnnual / 12; // 1600
      const esiEmployee = 0;
      const totalEmployeeDeduction = totalEmpDeductAnnual / 12;

      const takeHomeMonth = takeHomeAnnual / 12;

      const pfEmployer = pfErAnnual / 12; // 1600
      const esiEmployer = 0;
      const totalEmployerContrib = totalErContribAnnual / 12;

      const ctcMonth = ctcAnnual / 12;

      // ===== PDF Content =====
      let y = 40;

      // Employee Info Block
      doc.font('Times-New-Roman-Bold').fontSize(11).fillColor('black');
      doc.text(employeeName, MARGIN_LEFT, y);
      y += 16;
      doc.text(`Emp ID : ${employeeId}`, MARGIN_LEFT, y);
      y += 16;

      doc.font('Times-New-Roman-Bold').fontSize(10);
      const addressLines = employeeAddress.split('\n');
      for (const line of addressLines) {
        doc.text(line.trim(), MARGIN_LEFT, y);
        y += 14;
      }

      y += 10;
      const ROW_H = 20;

      // ===== TABLE =====

      // Row: "Salary Structure" (full-width header)
      drawRow(doc, y, ROW_H, 'Salary Structure', null, null, { bold: true, header: true, sectionHeader: true });
      y += ROW_H;

      // Row: "Compensation and Benefits Structure"
      drawRow(doc, y, ROW_H, 'Compensation and Benefits Structure', null, null, { bold: true, header: true, sectionHeader: true });
      y += ROW_H;

      // Row: Column headers
      drawRow(doc, y, ROW_H, 'Particulars', 'Per Month', 'Per Annum', { bold: true, header: true });
      y += ROW_H;

      // Row: Rs. sub-header
      drawRow(doc, y, ROW_H, '', 'Rs.', 'Rs.', { bold: true, header: true });
      y += ROW_H;

      // Data rows
      const dataRows = [
        { label: 'Basic Salary', month: basic, annual: basicAnnual },
        { label: 'Dearness Allowance', month: da, annual: daAnnual },
        { label: 'House Rent Allowance', month: hra, annual: hraAnnual },
        { label: 'Conveyance Allowance', month: conveyance, annual: conveyanceAnnual },
        { label: 'Medical Allowance', month: medical, annual: medicalAnnual },
        { label: 'Special Allowance', month: specialAllowance, annual: specialAnnual },
      ];

      for (const row of dataRows) {
        const isMedical = row.label === 'Medical Allowance';
        const monthVal = isMedical ? '' : formatINR(row.month);
        const annualVal = isMedical ? '' : formatINR(row.annual);
        drawRow(doc, y, ROW_H, row.label, monthVal, annualVal);
        y += ROW_H;
      }

      // Gross Salary (A)
      drawRow(doc, y, ROW_H, 'Gross Salary(A)', formatINR(grossMonth), formatINR(grossAnnual), { bold: true });
      y += ROW_H;

      // Deduction header
      drawRow(doc, y, ROW_H, 'Deduction : Employee Contribution', null, null, { sectionHeader: true });
      y += ROW_H;

      // PF Employee
      drawRow(doc, y, ROW_H, 'Provident Fund', formatINR(pfEmployee), formatINR(pfEmpAnnual));
      y += ROW_H;

      // ESI Employee
      drawRow(doc, y, ROW_H, 'ESI', formatINR(esiEmployee), formatINR(esiEmpAnnual));
      y += ROW_H;

      // Sum Employee Contribution (B)
      drawRow(doc, y, ROW_H, 'Sum up of Employee Contribution(B)', formatINR(totalEmployeeDeduction), formatINR(totalEmpDeductAnnual), { bold: true });
      y += ROW_H;

      // Empty spacer row
      drawRow(doc, y, ROW_H, '', '', '');
      y += ROW_H;

      // Take Home Salary
      drawRow(doc, y, ROW_H, 'Take Home Salary : A - B', formatINR(takeHomeMonth), formatINR(takeHomeAnnual), { bold: true });
      y += ROW_H;

      // Empty spacer row
      drawRow(doc, y, ROW_H, '', '', '');
      y += ROW_H;

      // Employer Contribution header
      drawRow(doc, y, ROW_H, 'Other benefits : Employer Contribution', null, null, { bold: true, sectionHeader: true });
      y += ROW_H;

      // PF Employer
      drawRow(doc, y, ROW_H, 'Provident Fund', formatINR(pfEmployer), formatINR(pfErAnnual));
      y += ROW_H;

      // ESI Employer
      drawRow(doc, y, ROW_H, 'ESI', formatINR(esiEmployer), formatINR(esiErAnnual));
      y += ROW_H;

      // Sum Employer Contribution (C)
      drawRow(doc, y, ROW_H, 'Sum up of Employer Contribution(C)', formatINR(totalEmployerContrib), formatINR(totalErContribAnnual), { bold: true });
      y += ROW_H;

      // Total CTC
      drawRow(doc, y, ROW_H, 'Total Cost to the Company : A+C', formatINR(ctcMonth), formatINR(ctcAnnual), { bold: true });
      y += ROW_H;

      // Empty spacer
      drawRow(doc, y, ROW_H, '', '', '');
      y += ROW_H;

      // Rupees in Words row
      const wordsRowH = 22;
      const ctcInWords = convertNumberToWords(ctcAnnual);
      drawRow(doc, y, wordsRowH, `Rupees in Words : ${ctcInWords}`, null, null, { bold: true, sectionHeader: true });
      y += wordsRowH;

      // Signature
      if (fs.existsSync(signaturePath)) {
        y += 20;
        const sigWidth = 100;
        const sigX = (PAGE_W - sigWidth) / 2;
        doc.image(signaturePath, sigX, y, { width: sigWidth });
      }

      y += 70;
      doc.font('Times-New-Roman').fontSize(9).fillColor('black');
      doc.text('Arpina Solutions Private Limited', 0, y, { align: 'center', width: PAGE_W });
      y += 13;
      doc.text('1-7-139/25, SRK Nagar,', 0, y, { align: 'center', width: PAGE_W });
      y += 13;
      doc.text('Near Pochamma Temple, Musheerabad,', 0, y, { align: 'center', width: PAGE_W });
      y += 13;
      doc.text('Hyderabad, Telangana - 500048.', 0, y, { align: 'center', width: PAGE_W });

      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}

module.exports = { generateSalaryStructurePDF };
