const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const sharp = require('sharp');

/**
 * Checks whether a MIME type / extension is a raster image that should be converted to WebP.
 */
function isConvertibleImage(mimeType = '', originalName = '') {
  const m = String(mimeType).toLowerCase();
  const ext = path.extname(String(originalName)).toLowerCase();
  if (m === 'image/svg+xml' || ext === '.svg') return false;
  return m.startsWith('image/') || ['.jpg', '.jpeg', '.png', '.bmp', '.tiff', '.tif', '.gif', '.avif', '.webp'].includes(ext);
}

/**
 * Converts an uploaded image file on disk to an optimized WebP file.
 * - Preserves alpha transparency (logos, cutouts, PNGs)
 * - Caps max width/height at 1920px without upscaling
 * - Deletes the original non-WebP temp file
 * - Returns final metadata + SHA-256 hash of the WebP file
 */
async function convertUploadedImageToWebp(inputPath, { quality = 84, maxDim = 1920, preserveOriginalIfSame = false } = {}) {
  const dir = path.dirname(inputPath);
  const currentExt = path.extname(inputPath).toLowerCase();
  const baseName = path.basename(inputPath, currentExt);
  const outFilename = `${baseName}.webp`;
  const outPath = path.join(dir, outFilename);
  const tmpOutPath = outPath === inputPath ? path.join(dir, `${baseName}.tmp-${Date.now()}.webp`) : outPath;

  const rawBuf = fs.readFileSync(inputPath);
  const pipeline = sharp(rawBuf, { failOnError: false }).rotate(); // Respect EXIF orientation
  const meta = await pipeline.metadata();

  if ((meta.width && meta.width > maxDim) || (meta.height && meta.height > maxDim)) {
    pipeline.resize({ width: maxDim, height: maxDim, fit: 'inside', withoutEnlargement: true });
  }

  const webpBuf = await pipeline
    .webp({ quality, effort: 4, alphaQuality: 92 })
    .toBuffer();

  fs.writeFileSync(tmpOutPath, webpBuf);

  if (tmpOutPath !== outPath) {
    fs.renameSync(tmpOutPath, outPath);
  } else if (!preserveOriginalIfSame && inputPath !== outPath && fs.existsSync(inputPath)) {
    fs.unlinkSync(inputPath);
  }

  const sha256 = crypto.createHash('sha256').update(webpBuf).digest('hex');
  return {
    filename: outFilename,
    filePath: outPath,
    fileUrl: `/uploads/${outFilename}`,
    mimeType: 'image/webp',
    sizeBytes: webpBuf.length,
    rawSizeBytes: rawBuf.length,
    sha256,
  };
}

module.exports = { isConvertibleImage, convertUploadedImageToWebp };
