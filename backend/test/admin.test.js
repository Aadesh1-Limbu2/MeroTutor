const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { startTestApp } = require("./helpers");

describe("admin: approvals and support inbox", () => {
  let t, admin, alice, a1, a2, a3;
  before(async () => {
    t = await startTestApp("admin");
    admin = await t.makeAdminUser();
    alice = await t.signup("Alice", "alice@s.com");
    a1 = await t.makeTeacher(admin, "One", "one@t.com", {}, false);
    a2 = await t.makeTeacher(admin, "Two", "two@t.com", {}, false);
    a3 = await t.makeTeacher(admin, "Three", "three@t.com", {}, false);
  });
  after(async () => { await t.close(); });

  it("blocks everyone who is not an admin", async () => {
    for (const path of ["/admin/teachers", "/admin/support"]) {
      assert.equal((await t.call("GET", path)).status, 401);
      assert.equal((await t.call("GET", path, { token: alice.token })).status, 403);
    }
    assert.equal((await t.call("PATCH", `/admin/teachers/${a1.appId}/status`, { token: alice.token, body: { status: "approved" } })).status, 403);
  });

  it("lists applications with pagination, totals, status filter and account email", async () => {
    const all = (await t.call("GET", "/admin/teachers", { token: admin.token })).body;
    assert.equal(all.total, 3);
    assert.ok(all.items[0].accountEmail);
    assert.ok(Array.isArray(all.items[0].courses));
    const p = (await t.call("GET", "/admin/teachers?limit=2&page=2", { token: admin.token })).body;
    assert.equal(p.items.length, 1);
    assert.equal(p.totalPages, 2);
    assert.equal((await t.call("GET", "/admin/teachers?status=pending", { token: admin.token })).body.total, 3);
    assert.equal((await t.call("GET", "/admin/teachers?status=zzz", { token: admin.token })).status, 400);
    assert.equal((await t.call("GET", "/admin/teachers?limit=0", { token: admin.token })).status, 400);
  });

  it("approves, rejects with a reason, and keeps users.role in step", async () => {
    const patch = (id, body) => t.call("PATCH", `/admin/teachers/${id}/status`, { token: admin.token, body });
    assert.equal((await patch(a1.appId, { status: "pending" })).status, 400);
    assert.equal((await patch(99999, { status: "approved" })).status, 404);
    assert.equal((await patch(a1.appId, { status: "approved" })).body.status, "approved");
    assert.equal((await t.call("GET", "/me", { token: a1.token })).body.role, "teacher");

    const rej = await patch(a2.appId, { status: "rejected", reason: "  Add proof of qualification.  " });
    assert.equal(rej.body.rejectionReason, "Add proof of qualification.");
    assert.equal((await t.call("GET", "/me", { token: a2.token })).body.role, "student");

    // changing your mind: approving later clears the old reason
    assert.equal((await patch(a2.appId, { status: "approved" })).body.rejectionReason, "");
    // rejecting an approved teacher takes the role away; a reason is optional
    const r = await patch(a1.appId, { status: "rejected" });
    assert.equal(r.body.rejectionReason, "");
    assert.equal((await t.call("GET", "/me", { token: a1.token })).body.role, "student");
    assert.equal((await t.call("GET", `/teachers/${a1.appId}`)).status, 404);
  });

  it("never downgrades an admin who also applied to teach", async () => {
    const a = await t.call("POST", "/teachers/apply", { token: admin.token, body: t.teacherBody({ email: "admin@a.com" }) });
    await t.call("PATCH", `/admin/teachers/${a.body.id}/status`, { token: admin.token, body: { status: "rejected" } });
    assert.equal((await t.call("GET", "/me", { token: admin.token })).body.role, "admin");
  });

  it("shows the support inbox (newest first, paginated)", async () => {
    for (let i = 1; i <= 3; i++) await t.call("POST", "/support", { body: { name: `User ${i}`, email: `u${i}@x.com`, message: `Help ${i}` } });
    assert.equal((await t.call("POST", "/support", { body: { email: "bad", message: "x" } })).status, 400);
    assert.equal((await t.call("POST", "/support", { body: { email: "a@a.com", message: "   " } })).status, 400);
    const p1 = (await t.call("GET", "/admin/support?limit=2", { token: admin.token })).body;
    assert.equal(p1.total, 3);
    assert.equal(p1.items.length, 2);
    assert.equal(p1.items[0].message, "Help 3");
    assert.equal(p1.items[0].email, "u3@x.com");
    assert.equal((await t.call("GET", "/admin/support?limit=2&page=2", { token: admin.token })).body.items.length, 1);
    assert.equal((await t.call("GET", "/admin/support?page=x", { token: admin.token })).status, 400);
  });

  it("keeps a rejected application's reason out of public data", async () => {
    assert.ok(!JSON.stringify((await t.call("GET", "/teachers")).body).includes("qualification."));
    assert.ok(a3.appId);
  });
});
