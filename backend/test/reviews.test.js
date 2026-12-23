const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { startTestApp } = require("./helpers");

describe("ratings & reviews system", () => {
  let t, admin, teacher, alice, dave, bookingId, pendingBookingId;

  before(async () => {
    t = await startTestApp("reviews");
    admin = await t.makeAdminUser();
    teacher = await t.makeTeacher(admin, "Bob Teacher", "bob@t.com");
    alice = await t.signup("Alice", "alice@s.com");
    dave = await t.signup("Dave", "dave@s.com");

    // Accepted -> completed booking for Alice
    const b1 = await t.call("POST", "/bookings", {
      token: alice.token,
      body: { teacherId: teacher.appId, subject: "Mathematics", mode: "online", preferredDays: ["Mon"], preferredTime: "5 PM" },
    });
    bookingId = b1.body.id;
    await t.call("PATCH", `/bookings/${bookingId}`, { token: teacher.token, body: { action: "accept" } });

    // Pending booking for Dave
    const b2 = await t.call("POST", "/bookings", {
      token: dave.token,
      body: { teacherId: teacher.appId, subject: "Physics", mode: "online", preferredDays: ["Wed"], preferredTime: "6 PM" },
    });
    pendingBookingId = b2.body.id;
  });

  after(async () => { await t.close(); });

  it("blocks reviews before a booking is completed and enforces teacher-only completion", async () => {
    // Student cannot mark accepted booking as completed
    assert.equal((await t.call("PATCH", `/bookings/${bookingId}`, { token: alice.token, body: { action: "complete" } })).status, 403);
    // Cannot review an accepted (not completed) booking
    assert.equal((await t.call("POST", "/reviews", {
      token: alice.token,
      body: { bookingId, rating: 5, title: "Too early", comment: "Trying to review before completion." },
    })).status, 400);
    // Cannot complete a pending booking
    assert.equal((await t.call("PATCH", `/bookings/${pendingBookingId}`, { token: teacher.token, body: { action: "complete" } })).status, 409);

    // Teacher marks accepted booking as completed
    const done = await t.call("PATCH", `/bookings/${bookingId}`, { token: teacher.token, body: { action: "complete" } });
    assert.equal(done.status, 200);
    assert.equal(done.body.status, "completed");
  });

  it("validates rating, comment, ownership, and prevents duplicates", async () => {
    // Wrong student
    assert.equal((await t.call("POST", "/reviews", {
      token: dave.token,
      body: { bookingId, rating: 5, comment: "Not my booking at all." },
    })).status, 403);
    // Invalid rating & short comment
    assert.equal((await t.call("POST", "/reviews", {
      token: alice.token,
      body: { bookingId, rating: 6, comment: "Great teacher and lessons." },
    })).status, 400);
    assert.equal((await t.call("POST", "/reviews", {
      token: alice.token,
      body: { bookingId, rating: 5, comment: "short" },
    })).status, 400);

    // Valid review
    const ok = await t.call("POST", "/reviews", {
      token: alice.token,
      body: { bookingId, rating: 5, title: "Excellent!", comment: "Explained every topic clearly and patiently." },
    });
    assert.equal(ok.status, 201);

    // Duplicate blocked
    const dup = await t.call("POST", "/reviews", {
      token: alice.token,
      body: { bookingId, rating: 4, comment: "Trying to submit a second review." },
    });
    assert.equal(dup.status, 409);
  });

  it("allows editing own review only and serves aggregated public summary without private student info", async () => {
    const mine = (await t.call("GET", "/reviews/mine", { token: alice.token })).body;
    assert.equal(mine.length, 1);
    const revId = mine[0].id;

    // Dave cannot edit Alice's review
    assert.equal((await t.call("PUT", `/reviews/${revId}`, {
      token: dave.token,
      body: { rating: 1, comment: "Unauthorized edit attempt." },
    })).status, 403);

    // Alice edits her review
    assert.equal((await t.call("PUT", `/reviews/${revId}`, {
      token: alice.token,
      body: { rating: 4, title: "Very good", comment: "Updated review with more detail about classes." },
    })).status, 200);

    const pub = (await t.call("GET", `/reviews/teacher/${teacher.appId}`)).body;
    assert.equal(pub.summary.totalReviews, 1);
    assert.equal(pub.summary.averageRating, 4);
    assert.equal(pub.summary.distribution[4], 1);
    assert.equal(pub.items[0].studentName, "Alice");
    assert.ok(!JSON.stringify(pub).includes("alice@s.com"), "never leaks student email");
  });

  it("supports admin moderation (hide excludes from public summary, restore brings it back)", async () => {
    const pubBefore = (await t.call("GET", `/reviews/teacher/${teacher.appId}`)).body;
    const revId = pubBefore.items[0].id;

    // Non-admin blocked
    assert.equal((await t.call("GET", "/admin/reviews", { token: alice.token })).status, 403);
    assert.equal((await t.call("PATCH", `/admin/reviews/${revId}/status`, { token: teacher.token, body: { status: "hidden" } })).status, 403);

    // Admin hides review
    assert.equal((await t.call("PATCH", `/admin/reviews/${revId}/status`, { token: admin.token, body: { status: "hidden" } })).status, 200);
    const pubHidden = (await t.call("GET", `/reviews/teacher/${teacher.appId}`)).body;
    assert.equal(pubHidden.summary.totalReviews, 0);
    assert.equal(pubHidden.summary.averageRating, 0);

    // Admin sees hidden review with moderator recorded and restores it
    const admList = (await t.call("GET", "/admin/reviews?status=hidden", { token: admin.token })).body;
    assert.equal(admList.total, 1);
    assert.equal(admList.items[0].moderatorName, "Admin");

    assert.equal((await t.call("PATCH", `/admin/reviews/${revId}/status`, { token: admin.token, body: { status: "published" } })).status, 200);
    const pubRestored = (await t.call("GET", `/reviews/teacher/${teacher.appId}`)).body;
    assert.equal(pubRestored.summary.totalReviews, 1);
  });
});
