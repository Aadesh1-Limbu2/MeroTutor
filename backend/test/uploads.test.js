const { describe, it, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const {
  AVATAR_MAX_BYTES,
  CERT_MAX_BYTES,
  detectFileType,
  safeResolve,
  saveUpload,
  removeUpload,
} = require("../lib/uploads");

const PNG_HDR = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
const JPG_HDR = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
const PDF_HDR = Buffer.from("%PDF-1.4\n%test\n");
const EXE_HDR = Buffer.from("MZ\x90\x00\x03\x00\x00\x00\x04\x00\x00\x00");

describe("upload validation & safe storage", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "mt-uploads-"));
  after(() => { fs.rmSync(tmpDir, { recursive: true, force: true }); });

  it("detects PNG, JPEG, and PDF magic bytes and rejects executables", () => {
    assert.equal(detectFileType(PNG_HDR)?.mime, "image/png");
    assert.equal(detectFileType(JPG_HDR)?.mime, "image/jpeg");
    assert.equal(detectFileType(PDF_HDR)?.mime, "application/pdf");
    assert.equal(detectFileType(EXE_HDR), null);
    assert.equal(detectFileType(Buffer.from("<html><script>")), null);
  });

  it("prevents path traversal in safeResolve", () => {
    assert.equal(safeResolve(tmpDir, "avatars", "../secret.txt"), null);
    assert.equal(safeResolve(tmpDir, "avatars", "../../etc/passwd"), null);
    assert.equal(safeResolve(tmpDir, "avatars", "a/b.png"), null);
    assert.ok(safeResolve(tmpDir, "avatars", "valid-id.png"));
  });

  it("saves valid avatars and rejects PDFs, executables, and oversized files", () => {
    const ok = saveUpload(tmpDir, "avatars", PNG_HDR, { allowPdf: false, maxBytes: AVATAR_MAX_BYTES });
    assert.ok(ok.filename.endsWith(".png"));
    assert.equal(ok.mime, "image/png");
    removeUpload(tmpDir, "avatars", ok.filename);

    assert.ok(saveUpload(tmpDir, "avatars", PDF_HDR, { allowPdf: false, maxBytes: AVATAR_MAX_BYTES }).error);
    assert.ok(saveUpload(tmpDir, "avatars", EXE_HDR, { allowPdf: false, maxBytes: AVATAR_MAX_BYTES }).error);
    const big = Buffer.alloc(AVATAR_MAX_BYTES + 1, 0xff);
    assert.ok(saveUpload(tmpDir, "avatars", big, { allowPdf: false, maxBytes: AVATAR_MAX_BYTES }).error);
  });

  it("allows PDF certificates up to 5 MB and rejects executables", () => {
    const ok = saveUpload(tmpDir, "certificates", PDF_HDR, { allowPdf: true, maxBytes: CERT_MAX_BYTES });
    assert.ok(ok.filename.endsWith(".pdf"));
    assert.equal(ok.mime, "application/pdf");
    assert.ok(saveUpload(tmpDir, "certificates", EXE_HDR, { allowPdf: true, maxBytes: CERT_MAX_BYTES }).error);
  });
});
