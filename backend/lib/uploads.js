const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
const PROFILE_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
const CERT_MAX_BYTES = 5 * 1024 * 1024;

const MIME_MAP = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".pdf": "application/pdf",
};

// Inspects magic bytes rather than trusting Content-Type or filename extension.
function detectFileType(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: ".jpg", mime: "image/jpeg", kind: "image" };
  }
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
      buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a) {
    return { ext: ".png", mime: "image/png", kind: "image" };
  }
  if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") {
    return { ext: ".webp", mime: "image/webp", kind: "image" };
  }
  if (buf.subarray(0, 5).toString("ascii") === "%PDF-") {
    return { ext: ".pdf", mime: "application/pdf", kind: "pdf" };
  }
  return null;
}

function safeResolve(baseDir, subDir, filename) {
  if (!filename || typeof filename !== "string") return null;
  const base = path.resolve(baseDir, subDir);
  const safeName = path.basename(filename);
  if (safeName !== filename || safeName.includes("..")) return null;
  const full = path.resolve(base, safeName);
  if (!full.startsWith(base + path.sep)) return null;
  return full;
}

function saveUpload(baseDir, subDir, buf, { allowPdf = false, maxBytes }) {
  if (!Buffer.isBuffer(buf) || buf.length === 0) {
    return { error: "Please select a file to upload." };
  }
  if (buf.length > maxBytes) {
    return { error: `File is too large. Maximum allowed size is ${Math.round(maxBytes / (1024 * 1024))} MB.` };
  }
  const detected = detectFileType(buf);
  if (!detected || (detected.kind === "pdf" && !allowPdf)) {
    return {
      error: allowPdf
        ? "Only PDF, JPG, JPEG, PNG, and WebP files are allowed."
        : "Only JPG, JPEG, PNG, and WebP image files are allowed.",
    };
  }
  const dir = path.resolve(baseDir, subDir);
  fs.mkdirSync(dir, { recursive: true });
  const filename = `${crypto.randomUUID()}${detected.ext}`;
  const fullPath = safeResolve(baseDir, subDir, filename);
  fs.writeFileSync(fullPath, buf);
  return { filename, mime: detected.mime };
}

function removeUpload(baseDir, subDir, filename) {
  const full = safeResolve(baseDir, subDir, filename);
  if (full && fs.existsSync(full)) {
    try { fs.unlinkSync(full); } catch { /* ignore cleanup errors */ }
  }
}

function mimeForFile(filename) {
  const ext = path.extname(filename || "").toLowerCase();
  return MIME_MAP[ext] || "application/octet-stream";
}

module.exports = {
  AVATAR_MAX_BYTES,
  PROFILE_IMAGE_MAX_BYTES,
  CERT_MAX_BYTES,
  detectFileType,
  safeResolve,
  saveUpload,
  removeUpload,
  mimeForFile,
};
