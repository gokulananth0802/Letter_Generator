const PDFDocument = require("pdfkit");
const fs = require("fs");
const path = require("path");

/**
 * Format Date -> DD/MM/YYYY
 */
function formatDate(dateInput) {
  if (!dateInput) return "";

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
  if (isNaN(date.getTime())) {
    return String(dateInput);
  }
  let day, month, year;
  if (date.getHours() === 0 && date.getMinutes() === 0 && date.getSeconds() === 0) {
    day = String(date.getDate()).padStart(2, "0");
    month = String(date.getMonth() + 1).padStart(2, "0");
    year = date.getFullYear();
  } else {
    day = String(date.getUTCDate()).padStart(2, "0");
    month = String(date.getUTCMonth() + 1).padStart(2, "0");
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
 * Generates Relieving Letter PDF Buffer
 * 
 * @param {Object} details
 * @param {string} details.employeeName
 * @param {string} details.employeeAddress
 * @param {string} details.employeeId
 * @param {string} details.designation
 * @param {Date|string} details.dateOfJoining
 * @param {Date|string} details.letterDate
 * @param {Date|string} details.lastWorkingDate
 * @param {string} details.reasonForSeparation
 * @returns {Promise<Buffer>} Resolves with the PDF data buffer.
 */
function generateRelievingLetterBuffer(details) {
  const {
    employeeName,
    employeeAddress,
    employeeId,
    designation,
    dateOfJoining,
    letterDate,
    lastWorkingDate,
    reasonForSeparation,
  } = details;

  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: "A4",
        margin: 0,
      });

      const timesFontPath = path.join(__dirname, "..", "assets", "fonts", "times.ttf");
      const timesBoldFontPath = path.join(__dirname, "..", "assets", "fonts", "timesbd.ttf");

      const timesFontBuffer = getCachedAsset(timesFontPath);
      const timesBoldFontBuffer = getCachedAsset(timesBoldFontPath);

      if (timesFontBuffer) {
        doc.registerFont("Times-New-Roman", timesFontBuffer);
      } else {
        doc.registerFont("Times-New-Roman", timesFontPath);
      }

      if (timesBoldFontBuffer) {
        doc.registerFont("Times-New-Roman-Bold", timesBoldFontBuffer);
      } else {
        doc.registerFont("Times-New-Roman-Bold", timesBoldFontPath);
      }

      const chunks = [];
      doc.on("data", (chunk) => chunks.push(chunk));
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", (err) => reject(err));

      const logoPath = path.join(__dirname, "..", "assets", "logo.jpeg");
      const watermarkPath = path.join(__dirname, "..", "assets", "logo_watermark.png");
      const signaturePath = path.join(__dirname, "..", "assets", "signature.jpg");

      const logoBuffer = getCachedAsset(logoPath);
      const watermarkBuffer = getCachedAsset(watermarkPath);
      const signatureBuffer = getCachedAsset(signaturePath);

      const currentDate = formatDate(new Date());
      const formattedLetterDate = formatDate(letterDate);
      const formattedDateOfJoining = formatDate(dateOfJoining);
      const formattedLastWorkingDate = formatDate(lastWorkingDate);

      /**
       * WATERMARK
       */
      if (watermarkBuffer) {
        const watermarkImg = doc.openImage(watermarkBuffer);
        doc.save();
        doc.opacity(0.15);
        const wmWidth = 600;
        const wmX = (PAGE_W - wmWidth) / 2;
        const wmY = (PAGE_H - wmWidth * (watermarkImg.height / watermarkImg.width)) / 2;
        doc.image(watermarkImg, wmX, wmY, {
          width: wmWidth,
        });
        doc.restore();
      }

      /**
       * TOP BAR
       */
      doc.rect(0, 0, PAGE_W, 15).fill("#F7941D");

      /**
       * LOGO
       */
      if (logoBuffer) {
        const logoImg = doc.openImage(logoBuffer);
        const logoWidth = 300;
        const logoHeight = (logoImg.height / logoImg.width) * logoWidth;
        const logoX = (PAGE_W - logoWidth) / 2;
        const headerTop = 25;
        const headerBottom = 142;
        const logoY = headerTop + (headerBottom - headerTop - logoHeight) / 2;
        doc.image(logoImg, logoX, logoY, {
          width: logoWidth,
        });
      }

      /**
       * ORANGE BAR
       */
      doc.save();
      doc.fillColor("#F7941D");
      doc.moveTo(0, 142)
        .lineTo(320, 142)
        .lineTo(312, 154)
        .lineTo(0, 154)
        .closePath()
        .fill();
      doc.moveTo(326, 142)
        .lineTo(PAGE_W, 142)
        .lineTo(PAGE_W, 154)
        .lineTo(318, 154)
        .closePath()
        .fill();
      doc.restore();
      doc.fillColor("black");

      /**
       * TITLE
       */
      doc.font("Times-New-Roman-Bold")
        .fontSize(18)
        .text("RELIEVING LETTER", 0, 175, {
          align: "center",
          width: PAGE_W,
        });

      /**
       * DATE
       */
      let y = 210;
      doc.font("Times-New-Roman")
        .fontSize(10)
        .text(`Date: ${currentDate}`, MARGIN_LEFT, y, {
          align: "right",
          width: TEXT_WIDTH,
        });

      /**
       * FROM
       */
      y = 240;
      doc.font("Times-New-Roman-Bold")
        .fontSize(10)
        .text("From,", MARGIN_LEFT, y);
      y += 18;
      doc.font("Times-New-Roman-Bold")
        .text("Arpina Solutions Private Limited,", MARGIN_LEFT, y);
      y += 15;
      doc.font("Times-New-Roman")
        .text("1-7-139/25, SRK Nagar,", MARGIN_LEFT, y);
      y += 14;
      doc.text("Near Pochamma Temple, Musheerabad,", MARGIN_LEFT, y);
      y += 14;
      doc.text("Hyderabad, Telangana - 500048", MARGIN_LEFT, y);

      /**
       * TO
       */
      y += 28;
      doc.font("Times-New-Roman-Bold").text("To,", MARGIN_LEFT, y);
      y += 18;
      doc.font("Times-New-Roman-Bold")
        .text(`${employeeName} (${employeeId})`, MARGIN_LEFT, y);
      y += 15;
      doc.font("Times-New-Roman")
        .text(employeeAddress || "", MARGIN_LEFT, y);

      /**
       * SUBJECT
       */
      y = doc.y + 25;
      doc.font("Times-New-Roman-Bold")
        .text("Subject: Relieving Letter", MARGIN_LEFT, y);

      /**
       * SALUTATION
       */
      y += 30;
      doc.font("Times-New-Roman")
        .text(`Dear ${employeeName},`, MARGIN_LEFT, y);

      /**
       * BODY
       */
      y += 30;
      doc.font("Times-New-Roman")
        .fontSize(10)
        .text(
          "This is to acknowledge the receipt of your resignation letter dated ",
          MARGIN_LEFT,
          y,
          {
            continued: true,
            width: TEXT_WIDTH,
            lineGap: 5,
          }
        )
        .font("Times-New-Roman-Bold")
        .text(formattedLetterDate, { continued: true })
        .font("Times-New-Roman")
        .text(" and to confirm that you have been relieved from your duties with ", { continued: true })
        .font("Times-New-Roman-Bold")
        .text("Arpina Solutions Private Limited", { continued: true })
        .font("Times-New-Roman")
        .text(" effective ", { continued: true })
        .font("Times-New-Roman-Bold")
        .text(formattedLastWorkingDate, { continued: true })
        .font("Times-New-Roman")
        .text(". You joined the organization on ", { continued: true })
        .font("Times-New-Roman-Bold")
        .text(formattedDateOfJoining, { continued: true })
        .font("Times-New-Roman")
        .text(" and are leaving us due to ", { continued: true })
        .font("Times-New-Roman-Bold")
        .text(reasonForSeparation, { continued: false })
        .text(".");

      /**
       * SECOND PARAGRAPH
       */
      y = doc.y + 18;
      doc.font("Times-New-Roman")
        .text(
          "We appreciate your contributions during your tenure as a ",
          MARGIN_LEFT,
          y,
          {
            continued: true,
            width: TEXT_WIDTH,
            lineGap: 5,
          }
        )
        .font("Times-New-Roman-Bold")
        .text(designation, { continued: true })
        .font("Times-New-Roman")
        .text(
          " and wish you all the best in your future endeavors. For any reference checks, we will be happy to respond appropriately.",
          { continued: false }
        );

      /**
       * WARM REGARDS
       */
      y = doc.y + 30;
      doc.font("Times-New-Roman")
        .text("Warm Regards,", MARGIN_LEFT, y);

      /**
       * SIGNATURE
       */
      if (signatureBuffer) {
        y += 15;
        doc.image(signatureBuffer, MARGIN_LEFT, y, {
          width: 100,
        });
        y += 70;
      } else {
        y += 40;
      }

      /**
       * CEO
       */
      doc.font("Times-New-Roman-Bold")
        .text("Dinesh Sekar", MARGIN_LEFT, y);
      y += 16;
      doc.text("Chief Executive Officer", MARGIN_LEFT, y);
      y += 16;
      doc.font("Times-New-Roman")
        .text(`Date: ${currentDate}`, MARGIN_LEFT, y);

      /**
       * FOOTER
       */
      const footerY = PAGE_H - 45;
      doc.rect(0, footerY, PAGE_W, 45).fill("#F7941D");
      doc.fillColor("#FFFFFF")
        .font("Times-New-Roman-Bold")
        .fontSize(8)
        .text(
          "1-7-139/25, SRK NAGAR, NEAR POCHAMMA TEMPLE, MUSHEERABAD, HYDERABAD TG 500048 IN.",
          0,
          footerY + 11,
          {
            align: "center",
            width: PAGE_W,
          }
        )
        .text(
          "CONTACT : +91 79978 37237 | EMAIL : admin@arpinasolutions.com",
          0,
          footerY + 24,
          {
            align: "center",
            width: PAGE_W,
          }
        );
      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

async function generateRelievingLetterPDF(details, outputStream) {
  try {
    const buffer = await generateRelievingLetterBuffer(details);
    return new Promise((resolve, reject) => {
      outputStream.on("error", (err) => reject(err));
      outputStream.on("finish", () => resolve());
      outputStream.write(buffer);
      outputStream.end();
    });
  } catch (error) {
    throw error;
  }
}

module.exports = {
  generateRelievingLetterPDF,
  generateRelievingLetterBuffer,
};