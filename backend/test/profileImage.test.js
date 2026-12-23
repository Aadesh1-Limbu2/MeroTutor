const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { PROFILE_IMAGE_MAX_BYTES } = require("../lib/uploads");
const { startTestApp } = require("./helpers");

const PNG_HDR = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52]);
const JPG_HDR = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
const PDF_HDR = Buffer.from("%PDF-1.4\n%fake\n");
const EXE_HDR = Buffer.from("MZ\x90\x00\x03\x00\x00\x00\x04\x00\x00\x00");

describe("user profile image upload (/api/me/avatar)", () => {
  let t, tmpDir, student, teacher, admin;

  before(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "mt-profile-img-"));
    t = await startTestApp("profileimg", { UPLOAD_DIR: tmpDir });
    admin = await t.makeAdminUser();
    teacher = await t.makeTeacher(admin, "Bob Teacher", "bob@t.com");
    student = await t.signup("Alice", "alice@s.com");
  });

  after(async () => {
    await t.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  const upload = async (token, buf, contentType = "image/png") => {
    const res = await fetch(`${t.base}/me/avatar`, {
      method: "POST",
      headers: {
        "Content-Type": contentType,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: buf,
    });
    const body = await res.json().catch(() => null);
    return { status: res.status, body };
  };

  it("blocks unauthenticated uploads, reads, and deletes", async () => {
    assert.equal((await upload(null, PNG_HDR)).status, 401);
    assert.equal((await t.call("GET", "/me/avatar")).status, 401);
    assert.equal((await t.call("DELETE", "/me/avatar")).status, 401);
  });

  it("allows student and teacher to upload, view, replace, and persist their own profile images", async () => {
    const sUp = await upload(student.token, PNG_HDR, "image/png");
    assert.equal(sUp.status, 200);
    assert.match(sUp.body.avatarUrl, /^\/api\/me\/avatar\?v=/);
    assert.equal(sUp.body.user.avatarUrl, sUp.body.avatarUrl);

    // Persists on /me
    const me = await t.call("GET", "/me", { token: student.token });
    assert.equal(me.body.avatarUrl, sUp.body.avatarUrl);

    // Can fetch uploaded image with correct content type
    const imgRes = await fetch(`${t.base}/me/avatar`, { headers: { Authorization: `Bearer ${student.token}` } });
    assert.equal(imgRes.status, 200);
    assert.equal(imgRes.headers.get("content-type"), "image/png");
    assert.equal(imgRes.headers.get("x-content-type-options"), "nosniff");

    // Replacing removes the old file and updates avatarUrl
    const oldFile = new URL("http://localhost" + sUp.body.avatarUrl).searchParams.get("v");
    const sRep = await upload(student.token, JPG_HDR, "image/jpeg");
    assert.equal(sRep.status, 200);
    assert.notEqual(sRep.body.avatarUrl, sUp.body.avatarUrl);
    assert.equal(fs.existsSync(path.join(tmpDir, "profile-images", oldFile)), false);

    // Teacher upload does not affect student
    const tUp = await upload(teacher.token, PNG_HDR, "image/png");
    assert.equal(tUp.status, 200);
    assert.notEqual(tUp.body.avatarUrl, sRep.body.avatarUrl);
    const meAfter = await t.call("GET", "/me", { token: student.token });
    assert.equal(meAfter.body.avatarUrl, sRep.body.avatarUrl);
  });

  it("rejects non-image files (PDF, executable) and oversized files", async () => {
    assert.equal((await upload(student.token, PDF_HDR, "application/pdf")).status, 400);
    assert.equal((await upload(student.token, EXE_HDR, "application/octet-stream")).status, 400);
    const big = Buffer.alloc(PROFILE_IMAGE_MAX_BYTES + 2048, 0xff);
    const bigRes = await upload(student.token, big, "image/jpeg");
    assert.ok(bigRes.status === 400 || bigRes.status === 413);
  });

  it("removes the profile image and returns to default avatar (null)", async () => {
    const del = await t.call("DELETE", "/me/avatar", { token: student.token });
    assert.equal(del.status, 200);
    assert.equal(del.body.avatarUrl, null);
    assert.equal(del.body.user.avatarUrl, null);
    assert.equal((await t.call("GET", "/me/avatar", { token: student.token })).status, 404);
  });
});
