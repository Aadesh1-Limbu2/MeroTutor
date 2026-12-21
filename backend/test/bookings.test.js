const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { startTestApp } = require("./helpers");

describe("bookings", () => {
  let t, admin, bob, erin, alice, dave;
  const bk = (o = {}) => ({ teacherId: bob.appId, subject: "Mathematics", mode: "online", preferredDays: ["Mon", "Bogus"], preferredTime: "5 PM", message: "Need help", ...o });

  before(async () => {
    t = await startTestApp("bookings");
    admin = await t.makeAdminUser();
    bob = await t.makeTeacher(admin, "Bob Teacher", "bob@t.com");
    erin = await t.makeTeacher(admin, "Erin Online", "erin@t.com", { courses: ["English"], mode: "online", city: "", availability: ["Fri"] });
    alice = await t.signup("Alice", "alice@s.com");
    dave = await t.signup("Dave", "dave@s.com");
  });
  after(async () => { await t.close(); });

  it("validates a request", async () => {
    const post = (token, body) => t.call("POST", "/bookings", { token, body });
    assert.equal((await post(undefined, bk())).status, 401);
    assert.equal((await post(bob.token, bk())).status, 400, "cannot book yourself");
    assert.equal((await post(alice.token, bk({ mode: "hybrid" }))).status, 400);
    assert.equal((await post(alice.token, bk({ subject: "Chemistry" }))).status, 400);
    assert.equal((await post(alice.token, bk({ subject: "" }))).status, 400);
    assert.equal((await post(alice.token, bk({ teacherId: 99999 }))).status, 404);
    assert.equal((await post(alice.token, bk({ teacherId: erin.appId, subject: "English", mode: "offline" }))).status, 400, "online-only tutor");
    const pending = await t.makeTeacher(admin, "Pending P", "p@t.com", {}, false);
    assert.equal((await post(alice.token, bk({ teacherId: pending.appId }))).status, 404, "unapproved tutor");
    assert.equal((await post(alice.token, bk({ preferredDays: ["Tue"] }))).status, 400, "unavailable day rejected");
  });

  it("creates a pending request (subject match ignores case, invalid days are dropped)", async () => {
    const r = await t.call("POST", "/bookings", { token: alice.token, body: bk({ subject: "mathematics" }) });
    assert.equal(r.status, 200);
    assert.match(r.body.message, /Bob Teacher/);
    const mine = (await t.call("GET", "/bookings/mine", { token: alice.token })).body;
    assert.equal(mine.sent.length, 1);
    assert.equal(mine.sent[0].subject, "Mathematics");
    assert.deepEqual(mine.sent[0].preferredDays, ["Mon"]);
    assert.equal(mine.sent[0].teacher.email, undefined, "tutor contact hidden until accepted");
    assert.equal(mine.isTeacher, false);
    assert.deepEqual(mine.received, []);
  });

  it("scopes the pending-duplicate check by student, tutor AND subject", async () => {
    assert.equal((await t.call("POST", "/bookings", { token: alice.token, body: bk() })).status, 409, "same subject");
    assert.equal((await t.call("POST", "/bookings", { token: alice.token, body: bk({ preferredDays: ["Mon"], preferredTime: "5 pm", subject: "Physics" }) })).status, 409, "conflicting day and time");
    assert.equal((await t.call("POST", "/bookings", { token: alice.token, body: bk({ subject: "Physics", preferredTime: "6 PM" }) })).status, 200, "different subject and non-conflicting time is allowed");
    assert.equal((await t.call("POST", "/bookings", { token: dave.token, body: bk() })).status, 200, "other student is allowed");
  });

  it("never creates duplicates when the same request is sent many times at once", async () => {
    const fresh = await t.signup("Race", "race@s.com");
    const results = await Promise.all(Array.from({ length: 8 }, () => t.call("POST", "/bookings", { token: fresh.token, body: bk({ subject: "Physics" }) })));
    const codes = results.map((r) => r.status).sort();
    assert.equal(codes.filter((c) => c === 200).length, 1, `exactly one succeeds, got ${codes}`);
    assert.equal(codes.filter((c) => c === 409).length, 7);
    const [n] = await t.pool.execute("SELECT COUNT(*) AS n FROM bookings b JOIN users u ON u.id = b.student_id WHERE u.email = 'race@s.com'");
    assert.equal(n[0].n, 1);
  });

  it("shows the teacher their requests with student contact while open", async () => {
    const mine = (await t.call("GET", "/bookings/mine", { token: bob.token })).body;
    assert.equal(mine.isTeacher, true);
    assert.ok(mine.received.length >= 3);
    assert.equal(mine.received.find((x) => x.student.email === "alice@s.com").student.email, "alice@s.com");
  });

  it("only the tutor can accept or decline, only the student can cancel, only while pending", async () => {
    const received = (await t.call("GET", "/bookings/mine", { token: bob.token })).body.received;
    const aliceMath = received.find((x) => x.student.email === "alice@s.com" && x.subject === "Mathematics");
    const patch = (token, id, action) => t.call("PATCH", `/bookings/${id}`, { token, body: { action } });
    assert.equal((await patch(alice.token, aliceMath.id, "accept")).status, 403);
    assert.equal((await patch(dave.token, aliceMath.id, "cancel")).status, 403);
    assert.equal((await patch(dave.token, aliceMath.id, "accept")).status, 403);
    assert.equal((await patch(bob.token, aliceMath.id, "cancel")).status, 403);
    assert.equal((await patch(bob.token, aliceMath.id, "explode")).status, 400);
    assert.equal((await patch(bob.token, 99999, "accept")).status, 404);
    assert.equal((await patch(bob.token, aliceMath.id, "accept")).body.status, "accepted");
    assert.equal((await patch(bob.token, aliceMath.id, "decline")).status, 409);
    assert.equal((await patch(alice.token, aliceMath.id, "cancel")).status, 409);

    const sent = (await t.call("GET", "/bookings/mine", { token: alice.token })).body.sent;
    assert.equal(sent.find((x) => x.id === aliceMath.id).teacher.email, "bob@t.com", "tutor contact appears after accepting");

    const alicePhysics = received.find((x) => x.student.email === "alice@s.com" && x.subject === "Physics");
    assert.equal((await patch(alice.token, alicePhysics.id, "cancel")).body.status, "cancelled");
    const daveMath = received.find((x) => x.student.email === "dave@s.com");
    assert.equal((await patch(bob.token, daveMath.id, "decline")).body.status, "declined");
    const after = (await t.call("GET", "/bookings/mine", { token: bob.token })).body.received.find((x) => x.id === daveMath.id);
    assert.equal(after.student.email, undefined, "declined requests no longer share student contact");
    assert.equal(after.student.name, "Dave");
  });

  it("allows a new request once the earlier one is no longer pending", async () => {
    assert.equal((await t.call("POST", "/bookings", { token: alice.token, body: bk({ subject: "Physics", preferredTime: "7 PM" }) })).status, 200);
  });

  it("blocks admin from mutating another user's booking", async () => {
    const received = (await t.call("GET", "/bookings/mine", { token: bob.token })).body.received;
    const open = received.find((x) => x.status === "pending");
    assert.equal((await t.call("PATCH", `/bookings/${open.id}`, { token: admin.token, body: { action: "accept" } })).status, 403);
    assert.equal((await t.call("PATCH", `/bookings/${open.id}`, { token: admin.token, body: { action: "cancel" } })).status, 403);
  });
});
