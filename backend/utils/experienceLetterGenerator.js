const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

/**
 * Helper to format a date to DD/MM/YYYY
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

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN_LEFT = 50;
const TEXT_WIDTH = PAGE_W - MARGIN_LEFT - 50;

/**
 * Generates an Experience Letter PDF Buffer.
 *
 * @param {Object} details
 * @param {string} details.employeeName
 * @param {string} details.designation
 * @param {Date|string} details.joiningDate
 * @param {Date|string} details.leavingDate
 * @returns {Promise<Buffer>}
 */
function generateExperienceLetterBuffer(details) {
  const { employeeName, designation, joiningDate, leavingDate } = details;
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ size: 'A4', margin: 0 });

      // Register Times New Roman fonts via asset cache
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

      const formattedDate = formatDate(new Date());
      const formattedJoiningDate = formatDate(joiningDate);
      const formattedLeavingDate = formatDate(leavingDate);

      // Watermark
      if (watermarkBuffer) {
        const watermarkImg = doc.openImage(watermarkBuffer);
        doc.save();
        doc.opacity(0.15);
        const wmWidth = 600;
        const wmX = (PAGE_W - wmWidth) / 2;
        const wmY = (PAGE_H - (wmWidth * (watermarkImg.height / watermarkImg.width))) / 2;
        doc.image(watermarkImg, wmX, wmY, { width: wmWidth });
        doc.restore();
      }

      // Top orange bar
      doc.rect(0, 0, PAGE_W, 15).fill('#F7941D');

      // Logo
      if (logoBuffer) {
        const logoWidth = 300;
        const logoImg = doc.openImage(logoBuffer);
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
      doc.moveTo(0, 142).lineTo(320, 142).lineTo(312, 154).lineTo(0, 154).closePath().fill();
      doc.moveTo(326, 142).lineTo(PAGE_W, 142).lineTo(PAGE_W, 154).lineTo(318, 154).closePath().fill();
      doc.restore();

      doc.fillColor('black');

      // Title
      doc.font('Times-New-Roman-Bold').fontSize(18)
         .text('EXPERIENCE LETTER', 0, 175, { align: 'center', width: PAGE_W });

      // Date — right aligned
      let y = 210;
      doc.font('Times-New-Roman').fontSize(10)
         .text(`Date: ${formattedDate}`, MARGIN_LEFT, y, { align: 'right', width: TEXT_WIDTH });

      // Company address block
      y = 240;
      doc.font('Times-New-Roman-Bold').fontSize(10)
         .text('Arpina Solutions Private Limited,', MARGIN_LEFT, y);
      y += 15;
      doc.font('Times-New-Roman').fontSize(10)
         .text('1-7-139/25, SRK Nagar,', MARGIN_LEFT, y);
      y += 14;
      doc.text('Near Pochamma Temple, Musheerabad,', MARGIN_LEFT, y);
      y += 14;
      doc.text('Hyderabad, Telangana - 500048', MARGIN_LEFT, y);

      // TO WHOMSOEVER IT MAY CONCERN
      y += 40;
      doc.font('Times-New-Roman-Bold').fontSize(11)
         .text('TO WHOMSOEVER IT MAY CONCERN', MARGIN_LEFT, y);

      // Main paragraph
      y += 30;
      doc.font('Times-New-Roman').fontSize(10)
         .text('This is to certify that Mr/Ms. ', MARGIN_LEFT, y, { continued: true, lineGap: 5, width: TEXT_WIDTH })
         .font('Times-New-Roman-Bold').text(employeeName, { continued: true })
         .font('Times-New-Roman').text(' was employed with ', { continued: true })
         .font('Times-New-Roman-Bold').text('Arpina Solutions Private Limited', { continued: true })
         .font('Times-New-Roman').text(' as a ', { continued: true })
         .font('Times-New-Roman-Bold').text(designation, { continued: true })
         .font('Times-New-Roman').text(' from ', { continued: true })
         .font('Times-New-Roman-Bold').text(formattedJoiningDate, { continued: true })
         .font('Times-New-Roman').text(' to ', { continued: true })
         .font('Times-New-Roman-Bold').text(formattedLeavingDate, { continued: true })
         .font('Times-New-Roman').text('.', { continued: false });

      // Second paragraph
      y = doc.y + 16;
      doc.font('Times-New-Roman').fontSize(10)
         .text('During their tenure, he/she demonstrated professionalism, dedication, and a strong work ethic. He/She was instrumental in contributing to various projects and consistently met performance expectations.', MARGIN_LEFT, y, { lineGap: 5, width: TEXT_WIDTH });

      // Third paragraph
      y = doc.y + 16;
      doc.text('We thank ', MARGIN_LEFT, y, { continued: true, lineGap: 5, width: TEXT_WIDTH })
         .font('Times-New-Roman-Bold').text(employeeName, { continued: true })
         .font('Times-New-Roman').text(' for his/her valuable service and wish his/her success in future endeavors.', { continued: false });

      // Signature
      if (signatureBuffer) {
        y = doc.y + 24;
        doc.image(signatureBuffer, MARGIN_LEFT, y, { width: 100 });
      }

      y += 70;
      doc.font('Times-New-Roman').fontSize(10)
         .text('Sincerely,', MARGIN_LEFT, y);
      y += 22;
      doc.font('Times-New-Roman-Bold').fontSize(10)
         .text('Dinesh Sekar', MARGIN_LEFT, y);
      y += 14;
      doc.text('Chief Executive Officer', MARGIN_LEFT, y);
      y += 14;
      doc.font('Times-New-Roman').fontSize(10)
         .text(`Date: ${formattedDate}`, MARGIN_LEFT, y);

      // Footer
      const footerY = PAGE_H - 45;
      doc.rect(0, footerY, PAGE_W, 45).fill('#F7941D');
      doc.fillColor('#FFFFFF')
         .font('Times-New-Roman-Bold').fontSize(8)
         .text('1-7-139/25, SRK NAGAR, NEAR POCHAMMA TEMPLE, MUSHEERABAD, HYDERABAD TG 500048 IN.', 0, footerY + 11, { align: 'center', width: PAGE_W })
         .text('CONTACT : +91 79978 37237 | EMAIL : admin@arpinasolutions.com', 0, footerY + 24, { align: 'center', width: PAGE_W });

      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}

/**
 * Thin wrapper that retains existing single stream API structure.
 */
async function generateExperienceLetterPDF(details, outputStream) {
  try {
    const buffer = await generateExperienceLetterBuffer(details);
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
  generateExperienceLetterPDF,
  generateExperienceLetterBuffer
};