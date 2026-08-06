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

/**
 * Generates an Internship Training Certificate PDF and writes it to the outputStream.
 * @param {Object} details 
 * @param {string} details.name - Student Name
 * @param {string} details.regNo - Student Registration Number
 * @param {Date|string} details.startDate - Internship Start Date
 * @param {Date|string} details.endDate - Internship End Date
 * @param {Date|string} details.issueDate - Certificate Issue Date
 * @param {string} details.domain - Domain Name (e.g. AI & ML)
 * @param {string} details.department - Department Name
 * @param {string} details.keySkills - Key Skills
 * @param {WritableStream} outputStream - Stream to pipe PDF data into
 * @returns {Promise<void>} Resolves when finish event fires, rejects on error.
 */
function generateCertificateBuffer({ name, regNo, startDate, endDate, issueDate, domain, department, keySkills }) {
  return new Promise((resolve, reject) => {
    try {
      // 1. Create a zero-margin A4 PDF Document
      // A4 dimensions: 595.28 x 841.89 points
      const doc = new PDFDocument({
        size: 'A4',
        margin: 0
      });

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

      const formattedStartDate = formatDate(startDate);
      const formattedEndDate = formatDate(endDate);
      const formattedIssueDate = formatDate(issueDate || new Date());

      // 2. Draw Faint Watermark Logo (Centered)
      if (watermarkBuffer) {
        const watermarkImg = doc.openImage(watermarkBuffer);
        doc.save();
        doc.opacity(0.15); // Watermark
        // Logo width 400 pt, centered horizontally, and near vertical middle
        const wmWidth = 600;
        const wmHeight = wmWidth * (watermarkImg.height / watermarkImg.width);
        const wmX = (595.28 - wmWidth) / 2;
        const wmY = (841.89 - wmHeight) / 2;
        doc.image(watermarkImg, wmX, wmY, { width: wmWidth });
        doc.restore();
      }

      // 3. Top solid orange bar (height = 15pt)
      doc.rect(0, 0, 595.28, 15).fill('#F7941D');

      // 4. Logo image (vertically centered between top bar and accent bar)
      if (logoBuffer) {
        const logoWidth = 300;
        const logoX = (595.28 - logoWidth) / 2;

        // Read actual image dimensions to compute rendered height
        const logoImg = doc.openImage(logoBuffer);
        const logoHeight = (logoImg.height / logoImg.width) * logoWidth;

        // Center vertically between top bar (y=15) and accent bar (y=142)
        const headerTop = 25;
        const headerBottom = 142;
        const logoY = headerTop + (headerBottom - headerTop - logoHeight) / 2;

        doc.image(logoImg, logoX, logoY, { width: logoWidth });
      }

      // 5. Orange angled accent bar beneath the logo
      // Width = 595.28, Height = 12pt, Y = 145pt
      // Left polygon and Right polygon with a diagonal gap
      doc.save();
      doc.fillColor('#F7941D');
      
      // Left part: from x=0 to x=320, angled at the end
      doc.moveTo(0, 142)
         .lineTo(320, 142)
         .lineTo(312, 154)
         .lineTo(0, 154)
         .closePath()
         .fill();

      // Right part: from x=326 to x=595.28, angled at the start
      doc.moveTo(326, 142)
         .lineTo(595.28, 142)
         .lineTo(595.28, 154)
         .lineTo(318, 154)
         .closePath()
         .fill();
         
      doc.restore();

      // Set default text fill color
      doc.fillColor('black');

      // 6. Centered Title
      doc.font('Times-New-Roman-Bold')
         .fontSize(22)
         .text('Internship Training Certificate', 0, 190, {
           align: 'center',
           width: 595.28
         });

      // 7. Right-aligned Date
      doc.font('Times-New-Roman')
         .fontSize(11)
         .text(`Date: ${formattedIssueDate}`, 50, 228, {
           align: 'right',
           width: 495.28
         });

      // 8. Greeting
      doc.font('Times-New-Roman-Bold')
         .fontSize(11.5)
         .text('Dear Sir / Madam,', 50, 255);

      // 9. Main Certification Paragraph
      doc.font('Times-New-Roman')
         .fontSize(11)
         .text('This is to certify that Mr/Ms ', 50, 278, { continued: true, lineGap: 5, width: 495.28 })
         .font('Times-New-Roman-Bold').text(name, { continued: true })
         .font('Times-New-Roman').text(' (Reg No: ', { continued: true })
         .font('Times-New-Roman-Bold').text(regNo, { continued: true })
         .font('Times-New-Roman').text(') has successfully completed an internship at ', { continued: true })
         .font('Times-New-Roman-Bold').text('ARPINA SOLUTIONS PVT LTD', { continued: true })
         .font('Times-New-Roman').text(' from ', { continued: true })
         .font('Times-New-Roman-Bold').text(formattedStartDate, { continued: true })
         .font('Times-New-Roman').text(' to ', { continued: true })
         .font('Times-New-Roman-Bold').text(formattedEndDate, { continued: true })
         .font('Times-New-Roman').text('. During this period, Mr/Ms. ', { continued: true })
         .font('Times-New-Roman-Bold').text(name, { continued: true })
         .font('Times-New-Roman').text(' has demonstrated a strong work ethic and a willingness to learn, and has gained valuable experience in ', { continued: true })
         .font('Times-New-Roman-Bold').text(domain, { continued: false });

      // 10. Training Details
      doc.font('Times-New-Roman-Bold')
         .fontSize(11.5)
         .text('Training Details:', 50, 365);

      doc.font('Times-New-Roman')
         .fontSize(11)
         .text('Department: ', 50, 385, { continued: true })
         .font('Times-New-Roman-Bold').text(department, { continued: false });

      doc.font('Times-New-Roman')
         .fontSize(11)
         .text('Key Skills: ', 50, 403, { continued: true })
         .font('Times-New-Roman-Bold').text(keySkills, { continued: false });

      // 11. Performance Evaluation
      doc.font('Times-New-Roman-Bold')
         .fontSize(11.5)
         .text('Performance Evaluation:', 50, 435);

      doc.font('Times-New-Roman')
         .fontSize(11)
         .text('Mr/Ms. ', 50, 455, { continued: true, lineGap: 5, width: 495.28 })
         .font('Times-New-Roman-Bold').text(name, { continued: true })
         .font('Times-New-Roman').text(' has shown excellent dedication and enthusiasm during the internship program. Their performance has been evaluated based on their work quality, teamwork, and overall contribution to the organization.', { continued: false });

      // 12. Certificate Awarded
      doc.font('Times-New-Roman-Bold')
         .fontSize(11.5)
         .text('Certificate Awarded:', 50, 520);

      doc.font('Times-New-Roman')
         .fontSize(11)
         .text('We hereby award this certificate to Mr/Ms. ', 50, 540, { continued: true, lineGap: 5, width: 495.28 })
         .font('Times-New-Roman-Bold').text(name, { continued: true })
         .font('Times-New-Roman').text(' for their successful completion of the internship program and appreciate their hard work and commitment.', { continued: false });

      // 13. CEO Signature and Details
      if (signatureBuffer) {
        // signature.png is 274x209 (~1.3:1 ratio), width = 110, height = 84
        doc.image(signatureBuffer, 50, 585, { width: 110 });
      }

      // CEO Details below signature
      doc.font('Times-New-Roman-Bold')
         .fontSize(11)
         .text('For Arpina Solutions Private Limited', 50, 675);

      doc.font('Times-New-Roman')
         .fontSize(11)
         .text('Dinesh.S (Chief Executive Officer)', 50, 693)
         .text(`Date: ${formattedIssueDate}`, 50, 711);

      // 14. Full-width Orange Footer Bar (height = 45pt)
      const footerY = 841.89 - 45;
      doc.rect(0, footerY, 595.28, 45).fill('#F7941D');

      // Address & Contact info centered on the footer bar
      doc.fillColor('#FFFFFF')
         .font('Times-New-Roman-Bold')
         .fontSize(8)
         .text('1-7-139/25, SRK NAGAR, NEAR POCHAMMA TEMPLE, MUSHEERABAD, HYDERABAD TG 500048 IN.', 0, footerY + 11, {
           align: 'center',
           width: 595.28
         })
         .text('CONTACT : +91 79978 37237 | EMAIL : admin@arpinasolutions.com', 0, footerY + 24, {
           align: 'center',
           width: 595.28
         });

      // End document
      doc.end();

    } catch (error) {
      reject(error);
    }
  });
}

async function generateCertificatePDF(details, outputStream) {
  try {
    const buffer = await generateCertificateBuffer(details);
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
  generateCertificatePDF,
  generateCertificateBuffer
};
