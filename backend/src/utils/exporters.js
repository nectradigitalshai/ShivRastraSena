const fs = require('node:fs');
const path = require('node:path');
const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');
const QRCode = require('qrcode');

const LOGO_PATH = path.resolve(__dirname, '../../assets/logo.png');

const DEVANAGARI_FONT_CANDIDATES = [
  'C:\\Windows\\Fonts\\Nirmala.ttf',
  'C:\\Windows\\Fonts\\NirmalaS.ttf',
  'C:\\Windows\\Fonts\\mangal.ttf',
  '/usr/share/fonts/truetype/noto/NotoSansDevanagari-Regular.ttf',
];

const DEVANAGARI_BOLD_CANDIDATES = [
  'C:\\Windows\\Fonts\\NirmalaB.ttf',
  'C:\\Windows\\Fonts\\Nirmala.ttf',
  '/usr/share/fonts/truetype/noto/NotoSansDevanagari-Bold.ttf',
];

function findFont(candidates) {
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

async function sendExcelReport(res, filename, sheetTitle, columns, rows) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Shiv Rashtra Sena Digital Organization System';
  wb.created = new Date();
  const ws = wb.addWorksheet(sheetTitle.slice(0, 31));

  ws.columns = columns.map((c) => ({ header: c.header, key: c.key, width: c.width || 22 }));
  ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F1E3D' } };
  ws.getRow(1).alignment = { vertical: 'middle', horizontal: 'left' };

  rows.forEach((r) => ws.addRow(r));

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  await wb.xlsx.write(res);
  res.end();
}

function sendPdfReport(res, filename, title, subtitle, columns, rows) {
  const doc = new PDFDocument({ margin: 36, size: 'A4', layout: columns.length > 5 ? 'landscape' : 'portrait' });
  const regularFont = findFont(DEVANAGARI_FONT_CANDIDATES);
  const boldFont = findFont(DEVANAGARI_BOLD_CANDIDATES);

  if (regularFont) doc.registerFont('SRS', regularFont);
  if (boldFont) doc.registerFont('SRSBold', boldFont);
  const F = regularFont ? 'SRS' : 'Helvetica';
  const FB = boldFont ? 'SRSBold' : 'Helvetica-Bold';

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  doc.pipe(res);

  // Header Banner
  doc.rect(0, 0, doc.page.width, 66).fill('#0F1E3D');
  const textX = fs.existsSync(LOGO_PATH) ? 86 : 36;
  if (fs.existsSync(LOGO_PATH)) {
    doc.image(LOGO_PATH, 36, 12, { width: 42, height: 42 });
  }
  doc.fillColor('#F59E0B').font(FB).fontSize(17).text('SHIV RASHTRA SENA  |  शिव राष्ट्र सेना', textX, 16);
  doc.fillColor('#FFFFFF').font(F).fontSize(10).text(title, textX, 38);
  doc.fillColor('#CBD5E1').font(F).fontSize(8).text(`${subtitle}  •  Generated: ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`, textX, 51);

  doc.moveDown(3);
  const startX = 36;
  const availWidth = doc.page.width - 72;
  const colW = availWidth / Math.max(columns.length, 1);

  const drawTableHeader = (y) => {
    doc.rect(startX, y, availWidth, 22).fill('#EA580C');
    doc.fillColor('#FFFFFF').font(FB).fontSize(8.5);
    columns.forEach((c, i) => {
      doc.text(String(c.header), startX + i * colW + 4, y + 6, { width: colW - 8, ellipsis: true, lineBreak: false });
    });
    return y + 24;
  };

  let y = drawTableHeader(84);
  doc.font(F).fontSize(8);

  rows.forEach((row, rIdx) => {
    if (y > doc.page.height - 54) {
      doc.addPage();
      y = drawTableHeader(40);
      doc.font(F).fontSize(8);
    }
    if (rIdx % 2 === 0) {
      doc.rect(startX, y - 2, availWidth, 18).fill('#F8FAFC');
    }
    doc.fillColor('#0F172A');
    columns.forEach((c, i) => {
      const val = row[c.key] === null || row[c.key] === undefined ? '' : String(row[c.key]);
      doc.text(val, startX + i * colW + 4, y + 2, { width: colW - 8, ellipsis: true, lineBreak: false });
    });
    y += 18;
  });

  if (rows.length === 0) {
    doc.fillColor('#64748B').text('No records found.', startX + 6, y + 10);
  }

  doc.end();
}

async function generateCertificateOrLetterPdf(res, { filename, kind, number, name, roleOrTier, orgUnit, issueDate, validUntil, qrUrl, extraLines = [] }) {
  const doc = new PDFDocument({ margin: 48, size: 'A4' });
  const regularFont = findFont(DEVANAGARI_FONT_CANDIDATES);
  const boldFont = findFont(DEVANAGARI_BOLD_CANDIDATES);
  if (regularFont) doc.registerFont('SRS', regularFont);
  if (boldFont) doc.registerFont('SRSBold', boldFont);
  const F = regularFont ? 'SRS' : 'Helvetica';
  const FB = boldFont ? 'SRSBold' : 'Helvetica-Bold';

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  doc.pipe(res);

  // Ornamental Double Border
  doc.lineWidth(6).strokeColor('#0F1E3D').rect(24, 24, doc.page.width - 48, doc.page.height - 48).stroke();
  doc.lineWidth(2).strokeColor('#EA580C').rect(34, 34, doc.page.width - 68, doc.page.height - 68).stroke();

  // Crest Header
  if (fs.existsSync(LOGO_PATH)) {
    doc.image(LOGO_PATH, (doc.page.width - 66) / 2, 46, { width: 66, height: 66 });
  }
  doc.fillColor('#EA580C').font(FB).fontSize(26).text('शिव राष्ट्र सेना', 0, 118, { align: 'center' });
  doc.fillColor('#0F1E3D').font(FB).fontSize(18).text('SHIV RASHTRA SENA', 0, 148, { align: 'center' });
  doc.fillColor('#475569').font(F).fontSize(10).text('ONE ORGANIZATION – ONE DIGITAL PLATFORM', 0, 170, { align: 'center' });

  doc.moveTo(100, 188).lineTo(doc.page.width - 100, 188).lineWidth(1.5).strokeColor('#F59E0B').stroke();

  const heading = kind === 'APPOINTMENT_LETTER'
    ? 'OFFICIAL APPOINTMENT LETTER / डिजिटल नियुक्ति पत्र'
    : 'FINAL MEMBERSHIP CERTIFICATE / स्थायी सदस्यता प्रमाण पत्र';

  doc.fillColor('#0F1E3D').font(FB).fontSize(16).text(heading, 60, 200, { align: 'center' });
  doc.fillColor('#64748B').font(F).fontSize(10).text(`Ref No / क्रमांक: ${number}`, 60, 228, { align: 'center' });

  doc.moveDown(2);
  doc.fillColor('#1E293B').font(F).fontSize(12);
  doc.text('This is to certify that / यह प्रमाणित किया जाता है कि', 72, 260, { align: 'center' });
  doc.fillColor('#EA580C').font(FB).fontSize(22).text(name, 72, 290, { align: 'center' });
  doc.fillColor('#0F1E3D').font(FB).fontSize(14).text(roleOrTier, 72, 330, { align: 'center' });
  doc.fillColor('#334155').font(F).fontSize(12).text(orgUnit, 72, 358, { align: 'center' });

  let ly = 410;
  extraLines.forEach((line) => {
    doc.fillColor('#334155').font(F).fontSize(11).text(line, 72, ly, { align: 'center' });
    ly += 22;
  });

  doc.fillColor('#475569').font(F).fontSize(10)
    .text(`Issue Date / जारी दिनांक: ${issueDate}`, 72, 520)
    .text(`Validity / वैधता: ${validUntil || 'Active / सक्रिय'}`, 72, 538);

  // Real QR Code
  const qrBuffer = await QRCode.toBuffer(qrUrl, { width: 130, margin: 1, color: { dark: '#0F1E3D', light: '#FFFFFF' } });
  doc.image(qrBuffer, doc.page.width - 190, 560, { width: 120, height: 120 });
  doc.fillColor('#64748B').font(F).fontSize(8).text('Scan to Verify / सत्यापन हेतु स्कैन करें', doc.page.width - 198, 686, { width: 136, align: 'center' });

  doc.fillColor('#0F1E3D').font(FB).fontSize(11).text('National Head Office / राष्ट्रीय मुख्यालय', 72, 650);
  doc.fillColor('#475569').font(F).fontSize(9).text('Authorized Digital Signatory • Digitally Verified Record', 72, 668);

  doc.end();
}

module.exports = {
  sendExcelReport,
  sendPdfReport,
  generateCertificateOrLetterPdf,
};
