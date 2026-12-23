const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { buildNotificationEmail, createMailer } = require("../lib/mailer");
const { notifyUser } = require("../lib/notifications");
const { startTestApp } = require("./helpers");

describe("email templates & validation", () => {
  it("builds safe HTML and plain text notification emails", () => {
    const { html, text } = buildNotificationEmail({
      name: "<b>Alice</b>",
      title: "Booking accepted",
      lines: ["Your Math booking was accepted.", "Schedule: Mon · 5 PM"],
      actionLabel: "View Dashboard",
      actionUrl: "http://localhost:5173/profile",
      footerNote: "Security note",
    });
    assert.match(html, /MeroTutor/);
    assert.match(html, /Booking accepted/);
    assert.doesNotMatch(html, /<b>Alice<\/b>/);
    assert.match(text, /Your Math booking was accepted\./);
    assert.match(text, /http:\/\/localhost:5173\/profile/);
  });

  it("rejects invalid recipient addresses", async () => {
    const mailer = createMailer({ smtp: { host: "" } });
    await assert.rejects(
      () => mailer.sendNotificationEmail({ to: "not-an-email", name: "X", subject: "Hi", title: "Hi", lines: ["Test"] }),
      /Invalid recipient/,
    );
  });
});

describe("automated email notifications & logs", () => {
  let t, admin, teacher, student;
  const sent = [];
  let failOnce = false;
  const wait = () => new Promise((r) => setTimeout(r, 80));

  const spyMailer = {
    async sendNotificationEmail(msg) {
      if (failOnce) {
        failOnce = false;
        const err = new Error("Temp SMTP failure");
        err.code = "ETIMEDOUT";
        throw err;
      }
      sent.push(msg);
    },
    async sendPasswordResetEmail(msg) {
      sent.push(msg);
    },
  };

  before(async () => {
    t = await startTestApp("notif", {}, { mailer: spyMailer });
    admin = await t.makeAdminUser();
    teacher = await t.makeTeacher(admin, "Bob Teacher", "bob@t.com");
    student = await t.signup("Alice", "alice@s.com");
    await wait();
    sent.length = 0;
  });
  after(async () => { await t.close(); });

  it("sends booking lifecycle emails (submitted, accepted, cancelled)", async () => {
    const b1 = await t.call("POST", "/bookings", {
      token: student.token,
      body: { teacherId: teacher.appId, subject: "Mathematics", mode: "online", preferredDays: ["Mon"], preferredTime: "5 PM" },
    });
    assert.equal(b1.status, 200);
    await wait();
    assert.ok(sent.some((m) => m.to === "alice@s.com" && /Booking request sent/i.test(m.subject)));
    assert.ok(sent.some((m) => m.to === "bob@t.com" && /New booking request/i.test(m.subject)));

    sent.length = 0;
    const acc = await t.call("PATCH", `/bookings/${b1.body.id}`, { token: teacher.token, body: { action: "accept" } });
    assert.equal(acc.status, 200);
    await wait();
    assert.ok(sent.some((m) => m.to === "alice@s.com" && /Booking accepted/i.test(m.subject)));

    const [logs] = await t.pool.execute(
      "SELECT type, status FROM notification_logs WHERE related_id = ? AND status = 'sent'",
      [b1.body.id],
    );
    assert.ok(logs.length >= 3);
  });

  it("respects email_updates preference for optional notifications but always sends password_changed", async () => {
    await t.call("PUT", "/me/preferences", { token: student.token, body: { emailUpdates: false } });
    sent.length = 0;

    await notifyUser({
      pool: t.pool, mailer: spyMailer, config: t.config, userId: student.user.id,
      type: "booking_declined", subject: "Optional", title: "Optional", lines: ["Should skip"], optional: true,
    });
    assert.equal(sent.length, 0);

    const [skipped] = await t.pool.execute(
      "SELECT status FROM notification_logs WHERE user_id = ? AND type = 'booking_declined' ORDER BY id DESC LIMIT 1",
      [student.user.id],
    );
    assert.equal(skipped[0].status, "skipped");

    const pw = await t.call("PUT", "/me/password", {
      token: student.token,
      body: { currentPassword: "secret12", newPassword: "NewStrongPassword12" },
    });
    assert.equal(pw.status, 200);
    await wait();
    assert.ok(sent.some((m) => m.to === "alice@s.com" && /password was changed/i.test(m.subject)));
  });

  it("logs failed notifications safely without crashing", async () => {
    failOnce = true;
    await notifyUser({
      pool: t.pool, mailer: spyMailer, config: t.config, userId: student.user.id,
      type: "booking_accepted", subject: "Will fail", title: "Will fail", lines: ["Test"], optional: false,
    });
    const [failed] = await t.pool.execute(
      "SELECT status, error_code FROM notification_logs WHERE user_id = ? AND status = 'failed' ORDER BY id DESC LIMIT 1",
      [student.user.id],
    );
    assert.equal(failed.length, 1);
    assert.equal(failed[0].error_code, "ETIMEDOUT");
  });
});
