const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

/**
 * Helper to format a date to DD/MM/YYYY
 * @param {Date|string} dateInput
 * @returns {string}
 */
function formatDate(dateInput) {
  if (!dateInput) return '';

  if (typeof dateInput === 'string') {
    const trimmed = dateInput.trim();
    // Match YYYY-MM-DD or YYYY-MM-DDT...
    const isoMatch = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
    if (isoMatch) {
      const year = isoMatch[1];
      const month = String(isoMatch[2]).padStart(2, '0');
      const day = String(isoMatch[3]).padStart(2, '0');
      return `${day}/${month}/${year}`;
    }

    // Match DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY
    const dmyMatch = trimmed.match(/^(\d{1,2})[-/\.](\d{1,2})[-/\.](\d{4})/);
    if (dmyMatch) {
      const day = String(dmyMatch[1]).padStart(2, '0');
      const month = String(dmyMatch[2]).padStart(2, '0');
      const year = dmyMatch[3];
      return `${day}/${month}/${year}`;
    }
  }

  const date = new Date(dateInput);
  if (isNaN(date.getTime())) return String(dateInput);

  let day, month, year;
  if (date.getHours() === 0 && date.getMinutes() === 0 && date.getSeconds() === 0) {
    day = String(date.getDate()).padStart(2, '0');
    month = String(date.getMonth() + 1).padStart(2, '0');
    year = date.getFullYear();
  } else {
    day = String(date.getUTCDate()).padStart(2, '0');
    month = String(date.getUTCMonth() + 1).padStart(2, '0');
    year = date.getUTCFullYear();
  }
  return `${day}/${month}/${year}`;
}

const assetCache = {};

/**
 * Caches and retrieves files from disk into memory buffers.
 */
function getCachedAsset(filePath) {
  if (assetCache[filePath] !== undefined) {
    return assetCache[filePath];
  }
  if (fs.existsSync(filePath)) {
    assetCache[filePath] = fs.readFileSync(filePath);
  } else {
    assetCache[filePath] = null;
  }
  return assetCache[filePath];
}

// A4 dimensions in points
const PAGE_W = 595.28;
const PAGE_H = 841.89;

// Shared layout constants
const MARGIN_LEFT = 50;
const MARGIN_RIGHT = 50;
const TEXT_WIDTH = PAGE_W - MARGIN_LEFT - MARGIN_RIGHT;
const FOOTER_HEIGHT = 45;
const FOOTER_Y = PAGE_H - FOOTER_HEIGHT;

/**
 * Draw the shared header (top orange bar, logo, angled accent bar) on the current page.
 */
function drawHeader(doc, logoImg) {
  // Top orange bar
  doc.rect(0, 0, PAGE_W, 15).fill('#F7941D');
  // Logo
  if (logoImg) {
    const logoWidth = 300;
    const logoHeight = (logoImg.height / logoImg.width) * logoWidth;
    const logoX = (PAGE_W - logoWidth) / 2;
    const headerTop = 25;
    const headerBottom = 142;
    const logoY = headerTop + (headerBottom - headerTop - logoHeight) / 2;
    doc.image(logoImg, logoX, logoY, { width: logoWidth });
  }
  // Orange angled accent bar
  doc.save();
  doc.fillColor('#F7941D');
  // Left part
  doc.moveTo(0, 142)
     .lineTo(320, 142)
     .lineTo(312, 154)
     .lineTo(0, 154)
     .closePath()
     .fill();
  // Right part
  doc.moveTo(326, 142)
     .lineTo(PAGE_W, 142)
     .lineTo(PAGE_W, 154)
     .lineTo(318, 154)
     .closePath()
     .fill();
  doc.restore();
}

/**
 * Draw the faint watermark logo centered on the current page.
 */
function drawWatermark(doc, watermarkImg) {
  if (!watermarkImg) return;
  doc.save();
  doc.opacity(0.15);
  const wmWidth = 600;
  const wmX = (PAGE_W - wmWidth) / 2;
  const wmY = (PAGE_H - (wmWidth * (watermarkImg.height / watermarkImg.width))) / 2;
  doc.image(watermarkImg, wmX, wmY, { width: wmWidth });
  doc.restore();
}

/**
 * Draw the orange footer bar with address & contact info.
 */
function drawFooter(doc) {
  doc.rect(0, FOOTER_Y, PAGE_W, FOOTER_HEIGHT).fill('#F7941D');
  doc.fillColor('#FFFFFF')
     .font('Times-New-Roman-Bold')
     .fontSize(8)
     .text('1-7-139/25, SRK NAGAR, NEAR POCHAMMA TEMPLE, MUSHEERABAD, HYDERABAD TG 500048 IN.', 0, FOOTER_Y + 11, {
       align: 'center',
       width: PAGE_W
     })
     .text('CONTACT : +91 79978 37237 | EMAIL : admin@arpinasolutions.com', 0, FOOTER_Y + 24, {
       align: 'center',
       width: PAGE_W
     });
}

/**
 * Start a new page with shared header, watermark, and footer.
 */
function newDecoratedPage(doc, logoImg, watermarkImg) {
  doc.addPage({ size: 'A4', margin: 0 });
  drawWatermark(doc, watermarkImg);
  drawHeader(doc, logoImg);
  drawFooter(doc);
  // Reset fill color for body text
  doc.fillColor('black');
}

/**
 * Generates a 4-page Appointment Letter PDF and collects chunks into a Buffer.
 *
 * @param {Object} details
 * @returns {Promise<Buffer>}
 */
function generateAppointmentLetterBuffer(details) {
  const {
    employeeName,
    employeeAddress,
    employeeId,
    position,
    date,
    startDate,
    salaryAmount,
    salaryInWords
  } = details;

  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ size: 'A4', margin: 0 });
      
      // Register Times New Roman fonts
      const timesFontPath = path.join(__dirname, '..', 'assets', 'fonts', 'times.ttf');
      const timesBoldFontPath = path.join(__dirname, '..', 'assets', 'fonts', 'timesbd.ttf');
      const timesFontBuffer = getCachedAsset(timesFontPath);
      const timesBoldFontBuffer = getCachedAsset(timesBoldFontPath);

      if (timesFontBuffer) {
        doc.registerFont('Times-New-Roman', timesFontBuffer);
      } else {
        doc.registerFont('Times-New-Roman', timesFontPath);
      }

      if (timesBoldFontBuffer) {
        doc.registerFont('Times-New-Roman-Bold', timesBoldFontBuffer);
      } else {
        doc.registerFont('Times-New-Roman-Bold', timesBoldFontPath);
      }

      const chunks = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', (err) => reject(err));

      const logoPath = path.join(__dirname, '..', 'assets', 'logo.jpeg');
      const watermarkPath = path.join(__dirname, '..', 'assets', 'logo_watermark.png');
      const signaturePath = path.join(__dirname, '..', 'assets', 'signature.jpg');
      
      const logoBuffer = getCachedAsset(logoPath);
      const watermarkBuffer = getCachedAsset(watermarkPath);
      const signatureBuffer = getCachedAsset(signaturePath);

      let logoImg = null;
      if (logoBuffer) {
        logoImg = doc.openImage(logoBuffer);
      }
      let watermarkImg = null;
      if (watermarkBuffer) {
        watermarkImg = doc.openImage(watermarkBuffer);
      }

      const formattedDate = formatDate(date || new Date());
      const formattedStartDate = formatDate(startDate);

      // ========================
      // PAGE 1
      // ========================
      drawWatermark(doc, watermarkImg);
      drawHeader(doc, logoImg);
      drawFooter(doc);
      doc.fillColor('black');

      // Title
      doc.font('Times-New-Roman-Bold')
         .fontSize(18)
         .text('APPOINTMENT LETTER', 0, 175, { align: 'center', width: PAGE_W });

      // Date & Ref
      let y = 210;
      doc.font('Times-New-Roman').fontSize(10);
      doc.text(`Date: ${formattedDate}`, MARGIN_LEFT, y);
      y += 15;
      doc.text(`Ref: HR/AL/24-25/EMP ID ${employeeId}`, MARGIN_LEFT, y);

      // Employee block
      y += 22;
      doc.font('Times-New-Roman').fontSize(10);
      doc.text(employeeName, MARGIN_LEFT, y);
      y += 14;
      
      // Split address by newlines
      const addressLines = employeeAddress ? String(employeeAddress).split('\n') : [];
      for (const line of addressLines) {
        doc.text(line.trim(), MARGIN_LEFT, y);
        y += 14;
      }

      // Subject line
      y += 6;
      doc.font('Times-New-Roman-Bold').fontSize(10);
      doc.text(`Subject: Appointment for post of ${position}`, MARGIN_LEFT, y, {
        width: TEXT_WIDTH,
        underline: false
      });

      // Greeting
      y += 22;
      doc.font('Times-New-Roman').fontSize(10);
      doc.text(`Dear Mr/Ms. ${employeeName},`, MARGIN_LEFT, y);

      // Opening paragraph
      y += 22;
      doc.font('Times-New-Roman').fontSize(10);
      doc.text('We are pleased to offer you, the position of ', MARGIN_LEFT, y, { continued: true, lineGap: 4, width: TEXT_WIDTH })
         .font('Times-New-Roman-Bold').text(position, { continued: true })
         .font('Times-New-Roman').text(' with ', { continued: true })
         .font('Times-New-Roman-Bold').text('ARPINA SOLUTIONS PVT LTD', { continued: true })
         .font('Times-New-Roman').text(' on the following terms and conditions:', { continued: false });

      // Section 1
      y = doc.y + 14;
      doc.font('Times-New-Roman-Bold').fontSize(10)
         .text('1. Commencement of employment', MARGIN_LEFT, y);
      y += 18;
      doc.font('Times-New-Roman').fontSize(10)
         .text('Your employment will be effective, as of ', MARGIN_LEFT, y, { continued: true, lineGap: 4, width: TEXT_WIDTH })
         .font('Times-New-Roman-Bold').text(formattedStartDate, { continued: true })
         .font('Times-New-Roman').text('. Your appointment will subject to satisfactory reference checks. Your employment contract will be minimum period of ONE YEAR, At the end of one year this contract will be automatically renewed for further terms of ONE YEAR unless the either parties give 30 days\' notice in advance indicating the unwillingness to renew the contract', { continued: false });

      // Section 2
      y = doc.y + 14;
      doc.font('Times-New-Roman-Bold').fontSize(10)
         .text('2. Job title', MARGIN_LEFT, y);
      y += 18;
      doc.font('Times-New-Roman').fontSize(10)
         .text('Your job title will be ', MARGIN_LEFT, y, { continued: true, lineGap: 4, width: TEXT_WIDTH })
         .font('Times-New-Roman-Bold').text(position, { continued: true })
         .font('Times-New-Roman').text(', and you will work under the Reporting or Departing Head or any other person deputed by him and will work in accordance with the direction given to you by the person under whom you may be directed to work', { continued: false });

      // Section 3
      y = doc.y + 14;
      doc.font('Times-New-Roman-Bold').fontSize(10)
         .text('3. Salary', MARGIN_LEFT, y);
      y += 18;
      doc.font('Times-New-Roman').fontSize(10)
         .text('Your salary and other benefits will be as set out in Schedule 1, hereto.', MARGIN_LEFT, y, { lineGap: 4, width: TEXT_WIDTH });

      // Section 4
      y = doc.y + 14;
      doc.font('Times-New-Roman-Bold').fontSize(10)
         .text('4. Place of posting', MARGIN_LEFT, y);
      y += 18;
      doc.font('Times-New-Roman').fontSize(10)
         .text('You will be posted at Hyderabad, Telangana. You may however be required to work at any place of business which the Company has, or may later acquire.', MARGIN_LEFT, y, { lineGap: 4, width: TEXT_WIDTH });

      // Section 5
      y = doc.y + 14;
      doc.font('Times-New-Roman-Bold').fontSize(10)
         .text('5. Hours of Work', MARGIN_LEFT, y);
      y += 18;
      doc.font('Times-New-Roman').fontSize(10)
         .text('The normal working days are Monday through Friday. You will be required to work for such hours as necessary for the proper discharge of your duties to the Company. The normal working hours are from 9:00 AM to 6:00 PM and you are expected to work not less than Fourty hours each week, and if necessary for additional hours depending on your responsibilities.', MARGIN_LEFT, y, { lineGap: 4, width: TEXT_WIDTH });

      // ========================
      // PAGE 2
      // ========================
      newDecoratedPage(doc, logoImg, watermarkImg);
      y = 175;
      doc.font('Times-New-Roman-Bold').fontSize(10)
         .text('6. Leave/Holidays', MARGIN_LEFT, y);
      y += 18;
      doc.font('Times-New-Roman').fontSize(10)
         .text('6.1 You are entitled to casual leave of 12 days.', MARGIN_LEFT, y, { lineGap: 4, width: TEXT_WIDTH });
      y = doc.y;
      doc.text('6.2 You are entitled to 12 working days of paid sick leave.', MARGIN_LEFT, y, { lineGap: 4, width: TEXT_WIDTH });
      y = doc.y;
      doc.text('6.3 The Company shall notify a list of declared holidays in the beginning of each year.', MARGIN_LEFT, y, { lineGap: 4, width: TEXT_WIDTH });

      // Section 7
      y = doc.y + 14;
      doc.font('Times-New-Roman-Bold').fontSize(10)
         .text('7. Nature of duties', MARGIN_LEFT, y);
      y += 18;
      doc.font('Times-New-Roman').fontSize(10)
         .text('You will perform to the best of your ability all the duties as are inherent in your post and such additional duties as the company may call upon you to perform, from time to time.', MARGIN_LEFT, y, { lineGap: 4, width: TEXT_WIDTH });

      // Section 8
      y = doc.y + 14;
      doc.font('Times-New-Roman-Bold').fontSize(10)
         .text('8. Company property', MARGIN_LEFT, y);
      y += 18;
      doc.font('Times-New-Roman').fontSize(10)
         .text('You will always maintain in good condition Company property, which may be entrusted to you for official use during the course of your employment and shall return all such property to the Company prior to relinquishment of your charge, failing which the cost of the same will be recovered from you by the Company.', MARGIN_LEFT, y, { lineGap: 4, width: TEXT_WIDTH });

      // Section 9
      y = doc.y + 14;
      doc.font('Times-New-Roman-Bold').fontSize(10)
         .text('9. Borrowing/accepting gifts', MARGIN_LEFT, y);
      y += 18;
      doc.font('Times-New-Roman').fontSize(10)
         .text('You will not borrow or accept any money, gift, reward or compensation for your personal gains from or otherwise place yourself under pecuniary obligation to any person/client with whom you may be having official dealings.', MARGIN_LEFT, y, { lineGap: 4, width: TEXT_WIDTH });

      // Section 10
      y = doc.y + 14;
      doc.font('Times-New-Roman-Bold').fontSize(10)
         .text('10. Termination', MARGIN_LEFT, y);
      y += 18;
      doc.font('Times-New-Roman').fontSize(10)
         .text('10.1 Your appointment can be terminated by the Company, without any reason, by giving you not less than One month prior notice in writing or salary in lieu thereof. For the purpose of this clause, salary shall mean basic salary.', MARGIN_LEFT, y, { lineGap: 4, width: TEXT_WIDTH });
      y = doc.y + 8;
      doc.text('10.2 You may terminate your employment with the Company, without any cause, by giving no less than Three Months prior notice or salary for unsaved period, left after adjustment of pending leaves, as on date. In case if fail to serve the notice you shall pay the two months\' salary (CTC) as penalty in the notice period. It is expressly mentioned that the leave credit available will not be used to calculate the notice period.', MARGIN_LEFT, y, { lineGap: 4, width: TEXT_WIDTH });
      y = doc.y + 8;
      doc.text('10.3 The Company reserves the right to terminate your employment summarily without any notice period or termination payment, if it has reasonable ground to believe you are guilty of misconduct or negligence, or have committed any fundamental breach of contract or caused any loss to the Company.', MARGIN_LEFT, y, { lineGap: 4, width: TEXT_WIDTH });
      y = doc.y + 8;
      doc.text('10.4 On the termination of your employment for whatever reason, you will return to the Company all property; documents and paper, both original and copies thereof, including any samples, literature, contracts, records, lists, drawings, blueprints, letters, notes, data and the like; and Confidential Information, in your possession or under your control relating to your employment or to clients\' business affairs.', MARGIN_LEFT, y, { lineGap: 4, width: TEXT_WIDTH });
      y = doc.y + 8;
      doc.text('10.5 Your probation will be for six months and your probation can be extended for a further period of six months based on your performance evaluated by the management. During probation your services can be terminated with immediate effect without assigning any reasons.', MARGIN_LEFT, y, { lineGap: 4, width: TEXT_WIDTH });

      // ========================
      // PAGE 3
      // ========================
      newDecoratedPage(doc, logoImg, watermarkImg);
      y = 175;
      doc.font('Times-New-Roman-Bold').fontSize(10)
         .text('11. Confidential Information', MARGIN_LEFT, y);
      y += 18;
      doc.font('Times-New-Roman').fontSize(10)
         .text('11.1 During your employment with the Company you will devote your whole time, attention and skill to the best of your ability for its business. You shall not, directly or indirectly, engage or associate yourself with, be connected with, concerned, employed or engaged in any other business or activities or any other post or work part time or pursue any course of study whatsoever, without the prior permission of the Company.', MARGIN_LEFT, y, { lineGap: 4, width: TEXT_WIDTH });
      y += 70;
      doc.font('Times-New-Roman').fontSize(10)
         .text('11.2 You must always maintain the highest degree of confidentiality and keep as confidential the records, documents and other Confidential Information relating to the business of the Company which may be known to you or confided in you by any means and you will use such records, documents and information only in a duly authorized manner in the interest of the Company. For the purposes of this clause \'Confidential Information\' means information about the Company\'s business and that of its customers which is not available to the general public and which may be learnt by you in the course of your employment. This includes, but is not limited to, information relating to the organization, its customer lists, employment policies, personnel, and information about the Company\'s products, processes including ideas, concepts, projections, technology, manuals, drawing, designs, specifications, and all papers, resumes, records and other documents containing such Confidential Information.', MARGIN_LEFT, y, { lineGap: 4, width: TEXT_WIDTH });
      y = doc.y + 8;
      doc.text('11.3 At no time, will you remove any Confidential Information from the office without permission.', MARGIN_LEFT, y, { lineGap: 4, width: TEXT_WIDTH });
      y = doc.y + 8;
      doc.text('11.4 Your duty to safeguard and not disclose Confidential Information will survive the expiration or termination of this Agreement and/or your employment with the Company.', MARGIN_LEFT, y, { lineGap: 4, width: TEXT_WIDTH });
      y = doc.y + 8;
      doc.text('11.5 Breach of the conditions of this clause will render you liable to summary dismissal under clause above in addition to any other remedy the Company may have against you in law.', MARGIN_LEFT, y, { lineGap: 4, width: TEXT_WIDTH });

      // Section 12
      y = doc.y + 14;
      doc.font('Times-New-Roman-Bold').fontSize(10)
         .text('12. Notices', MARGIN_LEFT, y);
      y += 18;
      doc.font('Times-New-Roman').fontSize(10)
         .text('Notices may be given by you to the Company at its registered office address. Notices may be given by the Company to you at the address intimated by you in the official records.', MARGIN_LEFT, y, { lineGap: 4, width: TEXT_WIDTH });

      // Section 13
      y = doc.y + 14;
      doc.font('Times-New-Roman-Bold').fontSize(10)
         .text('13. Applicability of Company Policy', MARGIN_LEFT, y);
      y += 18;
      doc.font('Times-New-Roman').fontSize(10)
         .text('The Company shall be entitled to make policy declarations from time to time pertaining to matters like leave entitlement, maternity leave, employees\' benefits, working hours, transfer policies, etc., and may alter the same from time to time at its sole discretion. All such policy decisions of the Company shall be binding on you and shall override this Agreement to that extent.', MARGIN_LEFT, y, { lineGap: 4, width: TEXT_WIDTH });

      // Section 14
      y = doc.y + 14;
      doc.font('Times-New-Roman-Bold').fontSize(10)
         .text('14. Governing Law/Jurisdiction', MARGIN_LEFT, y);
      y += 18;
      doc.font('Times-New-Roman').fontSize(10)
         .text('Your employment with the Company is subject to Indian laws. All disputes shall be subject to the jurisdiction of High Court, Telangana State only.', MARGIN_LEFT, y, { lineGap: 4, width: TEXT_WIDTH });

      // ========================
      // PAGE 4
      // ========================
      newDecoratedPage(doc, logoImg, watermarkImg);
      y = 185;
      doc.font('Times-New-Roman-Bold').fontSize(10)
         .text('15. Acceptance of our offer', MARGIN_LEFT, y);
      y += 18;
      doc.font('Times-New-Roman').fontSize(10)
         .text('Please confirm your acceptance of this Contract of Employment by signing and returning the duplicate copy.', MARGIN_LEFT, y, { lineGap: 4, width: TEXT_WIDTH });
      y = doc.y + 14;
      doc.text('We welcome you, and look forward to receiving your acceptance and to working with you.', MARGIN_LEFT, y, { lineGap: 4, width: TEXT_WIDTH });

      // Signature block
      y = doc.y + 20;
      doc.font('Times-New-Roman-Bold').fontSize(10)
         .text('Yours Sincerely,', MARGIN_LEFT, y);
      if (signatureBuffer) {
        y += 14;
        doc.image(signatureBuffer, MARGIN_LEFT, y, { width: 100 });
      }
      y += 70;
      doc.font('Times-New-Roman-Bold').fontSize(10)
         .text('Dinesh Sekar', MARGIN_LEFT, y);
      y += 14;
      doc.text('Chief Executive Officer', MARGIN_LEFT, y);
      y += 14;
      doc.font('Times-New-Roman').fontSize(10)
         .text(`Date: ${formattedDate}`, MARGIN_LEFT, y);

      // ========================
      // PAGE 5 — Schedule I
      // ========================
      newDecoratedPage(doc, logoImg, watermarkImg);
      y = 185;
      doc.font('Times-New-Roman-Bold').fontSize(13)
         .text('Schedule I - Compensation Details', 0, y, { align: 'center', width: PAGE_W });
      y += 30;
      doc.font('Times-New-Roman').fontSize(10)
         .text('You will be paid a total compensation of Rs.', MARGIN_LEFT, y, { continued: true, lineGap: 4, width: TEXT_WIDTH })
         .font('Times-New-Roman-Bold').text(`${salaryAmount}/-p.a.`, { continued: true })
         .font('Times-New-Roman').text('(Rupees ', { continued: true })
         .font('Times-New-Roman-Bold').text(salaryInWords, { continued: true })
         .font('Times-New-Roman').text(' per annum) on a Cost-To-Company basis (CTC). Salary will be paid to you on the fifth business day of the following calendar month, or on normal pay periods, which we decide upon', { continued: false });

      // Performance Bonus
      y = doc.y + 14;
      doc.font('Times-New-Roman-Bold').fontSize(10)
         .text('Performance Bonus & Salary review', MARGIN_LEFT, y);
      y += 18;
      doc.font('Times-New-Roman').fontSize(10)
         .text('You will be eligible for Performance Bonus and salary reviews at the discretion of the management. Salary reviews will be considered after completion of a minimum period of one year and will be based on your performance.', MARGIN_LEFT, y, { lineGap: 4, width: TEXT_WIDTH });

      // Retirement Benefits
      y = doc.y + 14;
      doc.font('Times-New-Roman-Bold').fontSize(10)
         .text('Retirement Benefits', MARGIN_LEFT, y);
      y += 18;
      doc.font('Times-New-Roman').fontSize(10)
         .text('Participation in Provident Fund Scheme is as per the applicable law. A contribution equivalent to 12% of Basic Salary will be the company\'s contribution that will come out of the employee\'s Flexible Benefits Plan (FBP). The employee\'s contribution of 12% will be deduction from monthly salary. An employee has the option to voluntarily contribute a higher percentage out of FBP to the PF scheme or out of PF contribution.', MARGIN_LEFT, y, { lineGap: 4, width: TEXT_WIDTH });
      y = doc.y;
      doc.text('Gratuity will be paid as per the provisions of the Gratuity Act, 1975.', MARGIN_LEFT, y, { lineGap: 4, width: TEXT_WIDTH });

      // Other Terms
      y = doc.y + 14;
      doc.font('Times-New-Roman-Bold').fontSize(10)
         .text('OTHER TERMS AND CONDITIONS', MARGIN_LEFT, y);
      y += 18;
      doc.font('Times-New-Roman').fontSize(10)
         .text('Rules, regulations and other benefits of the Company, as laid down in Employee Guidelines and modified from time to time by the Management, will apply to you & you will be expected to follow the employee Guidelines.', MARGIN_LEFT, y, { lineGap: 4, width: TEXT_WIDTH });

      // End document
      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}

/**
 * Backward compatibility wrapper. Writes the buffer generated to an output stream.
 */
async function generateAppointmentLetterPDF(details, outputStream) {
  try {
    const buffer = await generateAppointmentLetterBuffer(details);
    return new Promise((resolve, reject) => {
      outputStream.on('error', (err) => reject(err));
      outputStream.on('finish', () => resolve());
      outputStream.write(buffer);
      outputStream.end();
    });
  } catch (error) {
    throw error;
  }
}

module.exports = {
  generateAppointmentLetterPDF,
  generateAppointmentLetterBuffer
};