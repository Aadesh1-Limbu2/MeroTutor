const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { startTestApp } = require("./helpers");

describe("auth, profile and password", () => {
  let t;
  before(async () => { t = await startTestApp("auth"); });
  after(async () => { await t.close(); });

  it("validates signup input", async () => {
    assert.equal((await t.call("POST", "/auth/signup", { body: { name: "A", email: "bad", password: "secret12" } })).status, 400);
    assert.equal((await t.call("POST", "/auth/signup", { body: { name: "A", email: "a@a.com", password: "123" } })).status, 400);
    assert.equal((await t.call("POST", "/auth/signup", { body: { name: "A", email: "a@a.com", password: "1234567" } })).status, 400);
    assert.equal((await t.call("POST", "/auth/signup", { body: { name: "", email: "a@a.com", password: "secret12" } })).status, 400);
    assert.equal((await t.call("POST", "/auth/signup", { body: { name: "A", email: "a@a.com", password: "x".repeat(73) } })).status, 400);
  });

  it("creates accounts as students and rejects duplicate emails (any case)", async () => {
    const alice = await t.signup("Alice", "alice@s.com");
    assert.equal(alice.user.role, "student");
    assert.ok(alice.token);
    assert.equal((await t.call("POST", "/auth/signup", { body: { name: "A", email: "ALICE@s.com", password: "secret12" } })).status, 409);
  });

  it("signs in only with the right password", async () => {
    assert.equal((await t.call("POST", "/auth/signin", { body: { email: "alice@s.com", password: "nope" } })).status, 401);
    assert.equal((await t.call("POST", "/auth/signin", { body: { email: "nobody@s.com", password: "secret12" } })).status, 401);
    assert.equal((await t.call("POST", "/auth/signin", { body: { email: "alice@s.com", password: "secret12" } })).status, 200);
  });

  it("rejects missing, garbage and tampered tokens", async () => {
    assert.equal((await t.call("GET", "/me")).status, 401);
    assert.equal((await t.call("GET", "/me", { token: "garbage" })).status, 401);
    const { token } = await t.signin("alice@s.com");
    assert.equal((await t.call("GET", "/me", { token: token.slice(0, -3) + "abc" })).status, 401);
    assert.equal((await t.call("GET", "/me", { token })).status, 200);
  });

  it("updates the profile and trims input", async () => {
    const { token } = await t.signin("alice@s.com");
    const r = await t.call("PUT", "/me", { token, body: { name: "  Alice S.  ", phone: "9800000000", city: "Jhapa" } });
    assert.equal(r.status, 200);
    assert.equal(r.body.name, "Alice S.");
    assert.equal((await t.call("PUT", "/me", { token, body: { name: "   " } })).status, 400);
  });

  it("saves notification preferences on the account", async () => {
    const { token } = await t.signin("alice@s.com");
    assert.equal((await t.call("GET", "/me", { token })).body.emailUpdates, true);
    const r = await t.call("PUT", "/me/preferences", { token, body: { emailUpdates: false } });
    assert.equal(r.status, 200);
    assert.equal(r.body.emailUpdates, false);
    assert.equal(r.body.classReminders, true);
    assert.equal((await t.call("GET", "/me", { token })).body.emailUpdates, false);
    assert.equal((await t.call("PUT", "/me/preferences", { token, body: { emailUpdates: "yes" } })).status, 400);
  });

  it("validates password changes", async () => {
    const { token } = await t.signin("alice@s.com");
    const put = (body) => t.call("PUT", "/me/password", { token, body });
    assert.equal((await t.call("PUT", "/me/password", { body: { currentPassword: "secret12", newPassword: "newpass12" } })).status, 401);
    assert.equal((await put({ currentPassword: "wrong", newPassword: "newpass12" })).status, 400);
    assert.equal((await put({ currentPassword: "secret12", newPassword: "1234567" })).status, 400);
    assert.equal((await put({ currentPassword: "secret12", newPassword: "secret12" })).status, 400);
    assert.equal((await put({})).status, 400);
  });

  it("changing the password signs out other devices but keeps this one", async () => {
    const phone = await t.signin("alice@s.com");           // device 1
    const laptop = await t.signin("alice@s.com");          // device 2
    assert.equal((await t.call("GET", "/me", { token: phone.token })).status, 200);

    const r = await t.call("PUT", "/me/password", { token: laptop.token, body: { currentPassword: "secret12", newPassword: "newpass12" } });
    assert.equal(r.status, 200);
    assert.ok(r.body.token, "a fresh token is returned");

    assert.equal((await t.call("GET", "/me", { token: phone.token })).status, 401, "old token on the other device is dead");
    assert.equal((await t.call("GET", "/me", { token: laptop.token })).status, 401, "old token of this device is dead too");
    assert.equal((await t.call("GET", "/me", { token: r.body.token })).status, 200, "fresh token works");
    assert.equal((await t.call("POST", "/auth/signin", { body: { email: "alice@s.com", password: "secret12" } })).status, 401);
    assert.equal((await t.call("POST", "/auth/signin", { body: { email: "alice@s.com", password: "newpass12" } })).status, 200);
  });

  it("returns clean errors for bad JSON and unknown routes", async () => {
    assert.equal((await t.call("POST", "/auth/signin", { raw: "{bad json" })).status, 400);
    assert.equal((await t.call("GET", "/nothing-here")).status, 404);
  });

  it("stops accepting tokens of deleted accounts", async () => {
    const ghost = await t.signup("Ghost", "ghost@s.com");
    await t.pool.execute("DELETE FROM users WHERE email = 'ghost@s.com'");
    assert.equal((await t.call("GET", "/me", { token: ghost.token })).status, 401);
  });
});
