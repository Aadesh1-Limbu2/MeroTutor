const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { startTestApp } = require("./helpers");

describe("teachers: applications, discovery and edit policy", () => {
  let t, admin, bob;
  before(async () => {
    t = await startTestApp("teachers");
    admin = await t.makeAdminUser();
    bob = await t.makeTeacher(admin, "Bob Teacher", "bob@t.com", {}, false);
  });
  after(async () => { await t.close(); });

  it("validates applications", async () => {
    const u = await t.signup("Eve", "eve@t.com");
    const apply = (o) => t.call("POST", "/teachers/apply", { token: u.token, body: t.teacherBody({ email: "eve@t.com", ...o }) });
    assert.equal((await t.call("POST", "/teachers/apply", { body: t.teacherBody() })).status, 401);
    assert.equal((await apply({ courses: [] })).status, 400);
    assert.equal((await apply({ city: "" })).status, 400, "offline needs a city");
    assert.equal((await apply({ rate: "abc" })).status, 400);
    assert.equal((await apply({ email: "nope" })).status, 400);
    assert.equal((await apply({ mode: "teleport" })).status, 400);
  });

  it("stores courses and days in their own tables and returns them as lists", async () => {
    const r = await t.call("GET", "/teachers/mine", { token: bob.token });
    assert.equal(r.status, 200);
    assert.deepEqual(r.body.courses, ["Mathematics", "Physics"]);
    assert.deepEqual(r.body.availability, ["Mon", "Wed"]);
    assert.equal(r.body.status, "pending");
    const [c] = await t.pool.execute("SELECT COUNT(*) AS n FROM teacher_courses WHERE teacher_id = ?", [bob.appId]);
    assert.equal(c[0].n, 2);
    assert.equal((await t.call("POST", "/teachers/apply", { token: bob.token, body: t.teacherBody() })).status, 409);
  });

  it("de-duplicates courses ignoring case", async () => {
    const u = await t.signup("Dup", "dup@t.com");
    const r = await t.call("POST", "/teachers/apply", { token: u.token, body: t.teacherBody({ email: "dup@t.com", courses: ["Math", "math", " MATH "] }) });
    assert.deepEqual(r.body.courses, ["Math"]);
  });

  it("hides pending applications from the public", async () => {
    const list = (await t.call("GET", "/teachers")).body;
    assert.ok(!list.items.some((x) => x.id === bob.appId));
    assert.equal((await t.call("GET", `/teachers/${bob.appId}`)).status, 404);
  });

  describe("public discovery", () => {
    let ids;
    before(async () => {
      await t.call("PATCH", `/admin/teachers/${bob.appId}/status`, { token: admin.token, body: { status: "approved" } });
      const specs = [
        ["Anita Sharma", "anita@t.com", { courses: ["Computer Science", "Mathematics"], mode: "online", city: "", rate: 400, bio: "Loves algorithms" }],
        ["Binod Rai", "binod@t.com", { courses: ["English"], mode: "offline", city: "Itahari", rate: 300 }],
        ["Chandra Limbu", "chandra@t.com", { courses: ["Physics"], mode: "both", city: "Dharan", rate: null }],
        ["Dipa Karki", "dipa@t.com", { courses: ["Nepali"], mode: "online", city: "", rate: 200 }],
      ];
      ids = [];
      for (const [n, e, o] of specs) ids.push((await t.makeTeacher(admin, n, e, o)).appId);
    });

    it("lists approved teachers without private fields", async () => {
      const body = (await t.call("GET", "/teachers")).body;
      assert.equal(body.total, 5);
      assert.ok(body.items.some((x) => x.id === bob.appId));
      assert.ok(!/bob@t\.com|9811111111|user_id|userId|"email"|"phone"/.test(JSON.stringify(body)));
    });

    it("paginates with page, limit and totals", async () => {
      const p1 = (await t.call("GET", "/teachers?limit=2&page=1")).body;
      assert.equal(p1.items.length, 2);
      assert.equal(p1.total, 5);
      assert.equal(p1.totalPages, 3);
      const p3 = (await t.call("GET", "/teachers?limit=2&page=3")).body;
      assert.equal(p3.items.length, 1);
      const seen = new Set([...p1.items, ...(await t.call("GET", "/teachers?limit=2&page=2")).body.items, ...p3.items].map((x) => x.id));
      assert.equal(seen.size, 5, "no overlaps or gaps across pages");
      assert.equal((await t.call("GET", "/teachers?page=99&limit=2")).body.items.length, 0);
      assert.equal((await t.call("GET", "/teachers?page=0")).status, 400);
      assert.equal((await t.call("GET", "/teachers?page=abc")).status, 400);
      assert.equal((await t.call("GET", "/teachers?limit=1000")).status, 400);
    });

    it("filters by subject (word start), name, city, mode and max rate", async () => {
      const names = async (qs) => (await t.call("GET", "/teachers" + qs)).body.items.map((x) => x.fullName).sort();
      assert.deepEqual(await names("?subject=science"), ["Anita Sharma"], "word-start match: Computer Science");
      assert.deepEqual(await names("?subject=comp"), ["Anita Sharma"]);
      assert.deepEqual(await names("?subject=mathem"), ["Anita Sharma", "Bob Teacher"]);
      assert.deepEqual(await names("?q=algorithms"), ["Anita Sharma"], "bio search");
      assert.deepEqual(await names("?q=binod"), ["Binod Rai"], "name search");
      assert.deepEqual(await names("?q=english"), ["Binod Rai"], "course search");
      assert.deepEqual(await names("?city=dharan"), ["Chandra Limbu"]);
      assert.deepEqual(await names("?mode=online"), ["Anita Sharma", "Bob Teacher", "Chandra Limbu", "Dipa Karki"], "online includes both");
      assert.deepEqual(await names("?mode=both"), ["Bob Teacher", "Chandra Limbu"]);
      assert.deepEqual(await names("?maxRate=300"), ["Binod Rai", "Dipa Karki"], "tutors without a rate are excluded");
      assert.deepEqual(await names("?maxRate=300&mode=offline"), ["Binod Rai"]);
      assert.equal((await t.call("GET", "/teachers?mode=xyz")).status, 400);
      assert.equal((await t.call("GET", "/teachers?maxRate=abc")).status, 400);
    });

    it("treats wildcards and SQL as plain text", async () => {
      assert.equal((await t.call("GET", "/teachers?q=%25")).body.total, 0);
      assert.equal((await t.call("GET", "/teachers?subject=_")).body.total, 0);
      assert.equal((await t.call("GET", "/teachers?q=' OR 1=1 --")).body.total, 0);
    });

    it("shows a public detail page with isOwn", async () => {
      const anon = await t.call("GET", `/teachers/${bob.appId}`);
      assert.equal(anon.status, 200);
      assert.equal(anon.body.isOwn, false);
      assert.ok(!("email" in anon.body) && !("phone" in anon.body));
      assert.equal((await t.call("GET", `/teachers/${bob.appId}`, { token: bob.token })).body.isOwn, true);
      assert.equal((await t.call("GET", "/teachers/abc")).status, 400);
      assert.equal((await t.call("GET", "/teachers/99999")).status, 404);
    });
  });

  describe("editing your own application", () => {
    let edu;
    before(async () => { edu = await t.makeTeacher(admin, "Edu Teacher", "edu@t.com", { courses: ["Biology"], rate: 500 }); });

    it("rejects invalid edits and edits without an application", async () => {
      const nobody = await t.signup("Plain", "plain@t.com");
      assert.equal((await t.call("PUT", "/teachers/mine", { token: nobody.token, body: t.teacherBody() })).status, 404);
      assert.equal((await t.call("PUT", "/teachers/mine", { token: edu.token, body: t.teacherBody({ email: "edu@t.com", courses: [] }) })).status, 400);
    });

    it("applies logistics changes (rate, days, city, phone) instantly and stays approved", async () => {
      const r = await t.call("PUT", "/teachers/mine", { token: edu.token, body: t.teacherBody({
        fullName: "Edu Teacher", email: "edu@t.com", courses: ["Biology"], rate: 450, availability: ["Fri", "Sat"], city: "Mechinagar", phone: "9800000001", bio: "I teach math and physics." }) });
      assert.equal(r.status, 200);
      assert.equal(r.body.rate, 450);
      assert.deepEqual(r.body.availability, ["Fri", "Sat"]);
      assert.equal(r.body.status, "approved");
      assert.equal(r.body.requiresReview, false);
      assert.equal((await t.call("GET", `/teachers/${edu.appId}`)).body.rate, 450);
    });

    it("sends identity changes (courses, bio, qualification) back to admin review and hides the profile", async () => {
      const me = () => t.call("GET", "/me", { token: edu.token });
      assert.equal((await me()).body.role, "teacher");
      const r = await t.call("PUT", "/teachers/mine", { token: edu.token, body: t.teacherBody({
        fullName: "Edu Teacher", email: "edu@t.com", courses: ["Biology", "Chemistry"], rate: 450, availability: ["Fri", "Sat"], city: "Mechinagar", bio: "I teach math and physics." }) });
      assert.equal(r.body.status, "pending");
      assert.equal(r.body.requiresReview, true);
      assert.ok(r.body.changedFields.includes("courses"));
      assert.equal((await t.call("GET", `/teachers/${edu.appId}`)).status, 404, "hidden until re-approved");
      assert.equal((await me()).body.role, "student", "role follows approval");
      await t.call("PATCH", `/admin/teachers/${edu.appId}/status`, { token: admin.token, body: { status: "approved" } });
      assert.equal((await t.call("GET", `/teachers/${edu.appId}`)).status, 200);
      assert.equal((await me()).body.role, "teacher");
    });

    it("does not treat reordered or re-cased courses as a change", async () => {
      const r = await t.call("PUT", "/teachers/mine", { token: edu.token, body: t.teacherBody({
        fullName: "Edu Teacher", email: "edu@t.com", courses: ["chemistry", "BIOLOGY"], rate: 450, availability: ["Fri", "Sat"], city: "Mechinagar", bio: "I teach math and physics." }) });
      assert.equal(r.body.status, "approved");
    });

    it("moves a rejected application back to pending and clears the reason when edited", async () => {
      const z = await t.makeTeacher(admin, "Zed", "zed@t.com", {}, false);
      const rej = await t.call("PATCH", `/admin/teachers/${z.appId}/status`, { token: admin.token, body: { status: "rejected", reason: "Please add your qualification." } });
      assert.equal(rej.body.rejectionReason, "Please add your qualification.");
      assert.equal((await t.call("GET", "/teachers/mine", { token: z.token })).body.rejectionReason, "Please add your qualification.");
      const r = await t.call("PUT", "/teachers/mine", { token: z.token, body: t.teacherBody({ fullName: "Zed", email: "zed@t.com", qualification: "MSc" }) });
      assert.equal(r.body.status, "pending");
      assert.equal(r.body.rejectionReason, "");
    });
  });
});
