const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const { buildResetEmailHtml } = require("../lib/mailer");
const { startTestApp } = require("./helpers");

describe("password reset email template", () => {
  it("renders responsive branded HTML with reset link, expiry, and escapes HTML", () => {
    const html = buildResetEmailHtml({
      name: "<script>alert(1)</script>Alice",
      resetUrl: "https://app.example.com/reset-password?token=abc123",
      expiresMinutes: 20,
    });
    assert.match(html, /MeroTutor/);
    assert.match(html, /20 minutes/);
    assert.match(html, /https:\/\/app\.example\.com\/reset-password\?token=abc123/);
    assert.doesNotMatch(html, /<script>/);
  });
});

describe("password recovery & reset flow", () => {
  let t, student, teacher, admin;
  const sent = [];
  let failNextMail = false;

  const spyMailer = {
    async sendPasswordResetEmail(msg) {
      if (failNextMail) {
        failNextMail = false;
        throw new Error("SMTP down");
      }
      sent.push(msg);
    },
  };

  before(async () => {
    t = await startTestApp("pwreset", { RATE_LIMIT_FORGOT_MAX: "10" }, { mailer: spyMailer });
    admin = await t.makeAdminUser();
    teacher = await t.makeTeacher(admin, "Bob Teacher", "bob@t.com");
    student = await t.signup("Alice", "alice@s.com");
  });
  after(async () => { await t.close(); });

  it("validates email format and never reveals whether an email is registered", async () => {
    assert.equal((await t.call("POST", "/auth/forgot-password", { body: { email: "bad-email" } })).status, 400);

    const r1 = await t.call("POST", "/auth/forgot-password", { body: { email: "alice@s.com" } });
    const r2 = await t.call("POST", "/auth/forgot-password", { body: { email: "nobody@s.com" } });
    assert.equal(r1.status, 200);
    assert.equal(r2.status, 200);
    assert.equal(r1.body.message, r2.body.message);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].to, "alice@s.com");
  });

  it("stores only a SHA-256 hash and invalidates previous tokens on a new request", async () => {
    const firstUrl = sent.at(-1).resetUrl;
    const firstToken = new URL(firstUrl).searchParams.get("token");

    const r = await t.call("POST", "/auth/forgot-password", { body: { email: "alice@s.com" } });
    assert.equal(r.status, 200);
    const secondToken = new URL(sent.at(-1).resetUrl).searchParams.get("token");
    assert.notEqual(firstToken, secondToken);

    const [rows] = await t.pool.execute(
      "SELECT token_hash, used_at FROM password_reset_tokens WHERE user_id = ? ORDER BY id ASC",
      [student.user.id],
    );
    assert.equal(rows.length, 2);
    assert.notEqual(rows[0].token_hash, firstToken);
    assert.equal(rows[0].token_hash, crypto.createHash("sha256").update(firstToken).digest("hex"));
    assert.ok(rows[0].used_at, "previous token invalidated");
    assert.equal(rows[1].used_at, null, "latest token is active");

    // Old token cannot be used
    const oldTry = await t.call("POST", "/auth/reset-password", { body: { token: firstToken, newPassword: "newpassword12" } });
    assert.equal(oldTry.status, 400);
  });

  it("rejects weak passwords, invalid tokens, and expired tokens", async () => {
    const validToken = new URL(sent.at(-1).resetUrl).searchParams.get("token");
    assert.equal((await t.call("POST", "/auth/reset-password", { body: { token: validToken, newPassword: "short" } })).status, 400);
    assert.equal((await t.call("POST", "/auth/reset-password", { body: { token: "0".repeat(64), newPassword: "newpassword12" } })).status, 400);

    // Expire the latest token manually and verify rejection
    const hash = crypto.createHash("sha256").update(validToken).digest("hex");
    await t.pool.execute("UPDATE password_reset_tokens SET expires_at = DATE_SUB(NOW(), INTERVAL 1 MINUTE) WHERE token_hash = ?", [hash]);
    const expTry = await t.call("POST", "/auth/reset-password", { body: { token: validToken, newPassword: "newpassword12" } });
    assert.equal(expTry.status, 400);
    assert.match(expTry.body.message, /expired/i);
  });

  it("resets password, prevents token reuse, revokes old JWTs, and works for student, teacher, and admin", async () => {
    for (const acct of [student, teacher.user, admin]) {
      const email = acct.user.email;
      await t.call("POST", "/auth/forgot-password", { body: { email } });
      const tok = new URL(sent.at(-1).resetUrl).searchParams.get("token");
      const newPassword = `ResetPass_${acct.user.id}_123`;

      const ok = await t.call("POST", "/auth/reset-password", { body: { token: tok, newPassword } });
      assert.equal(ok.status, 200);

      // Token cannot be reused
      assert.equal((await t.call("POST", "/auth/reset-password", { body: { token: tok, newPassword: "anotherpass12" } })).status, 400);
      // Old JWT is revoked
      assert.equal((await t.call("GET", "/me", { token: acct.token })).status, 401);
      // Old password fails; new password succeeds
      assert.equal((await t.call("POST", "/auth/signin", { body: { email, password: "secret12" } })).status, 401);
      assert.equal((await t.call("POST", "/auth/signin", { body: { email, password: newPassword } })).status, 200);
    }
  });

  it("handles email delivery failure gracefully without leaking errors", async () => {
    failNextMail = true;
    const r = await t.call("POST", "/auth/forgot-password", { body: { email: student.user.email } });
    assert.equal(r.status, 200);
  });
});
