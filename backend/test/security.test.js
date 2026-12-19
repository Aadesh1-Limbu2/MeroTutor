const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { loadConfig, ConfigError } = require("../config");
const { startTestApp, SECRET } = require("./helpers");

describe("config validation", () => {
  const base = { JWT_SECRET: SECRET };
  it("refuses to start without a strong JWT_SECRET", () => {
    assert.throws(() => loadConfig({}), ConfigError);
    assert.throws(() => loadConfig({ JWT_SECRET: "short" }), /JWT_SECRET/);
    assert.throws(() => loadConfig({ JWT_SECRET: "change-this-to-a-long-random-text-aaaaaaaaaaaaaaaaaaaaaaaaaaa" }), /placeholder/);
    assert.doesNotThrow(() => loadConfig(base));
  });
  it("never falls back to a hardcoded secret", () => {
    assert.equal(loadConfig(base).jwtSecret, SECRET);
    assert.throws(() => loadConfig({ JWT_SECRET: "change-this-secret-in-production" }));
  });
  it("needs FRONTEND_URL in production and validates it", () => {
    assert.throws(() => loadConfig({ ...base, NODE_ENV: "production" }), /FRONTEND_URL/);
    assert.throws(() => loadConfig({ ...base, FRONTEND_URL: "not a url" }), /invalid/);
    assert.deepEqual(loadConfig({ ...base, FRONTEND_URL: "https://a.com/, http://localhost:3000" }).frontendOrigins, ["https://a.com", "http://localhost:3000"]);
    assert.deepEqual(loadConfig(base).frontendOrigins, ["http://localhost:5173"], "dev default");
  });
});

describe("HTTP security", () => {
  let t;
  before(async () => { t = await startTestApp("security", { FRONTEND_URL: "http://localhost:5173" }); });
  after(async () => { await t.close(); });

  it("sets security headers and hides the framework", async () => {
    const r = await t.call("GET", "/teachers");
    assert.equal(r.headers.get("x-content-type-options"), "nosniff");
    assert.equal(r.headers.get("x-powered-by"), null);
    assert.ok(r.headers.get("strict-transport-security"));
  });

  it("allows only the configured frontend origin", async () => {
    const ok = await t.call("GET", "/teachers", { headers: { Origin: "http://localhost:5173" } });
    assert.equal(ok.headers.get("access-control-allow-origin"), "http://localhost:5173");
    const bad = await t.call("GET", "/teachers", { headers: { Origin: "http://evil.example" } });
    assert.equal(bad.headers.get("access-control-allow-origin"), null);
    const pre = await fetch(t.base + "/bookings", { method: "OPTIONS", headers: { Origin: "http://evil.example", "Access-Control-Request-Method": "POST" } });
    assert.equal(pre.headers.get("access-control-allow-origin"), null, "preflight from another site is refused");
  });
});

describe("rate limiting", () => {
  let t;
  before(async () => {
    t = await startTestApp("ratelimit", { RATE_LIMIT_SIGNIN_MAX: "3", RATE_LIMIT_SIGNUP_MAX: "3", RATE_LIMIT_SUPPORT_MAX: "2" });
  });
  after(async () => { await t.close(); });

  it("limits repeated failed sign-ins but not successful ones", async () => {
    await t.signup("Rita", "rita@s.com");
    for (let i = 0; i < 5; i++) assert.equal((await t.call("POST", "/auth/signin", { body: { email: "rita@s.com", password: "secret1" } })).status, 200, "good logins are free");
    const wrong = () => t.call("POST", "/auth/signin", { body: { email: "rita@s.com", password: "wrong" } });
    assert.equal((await wrong()).status, 401);
    assert.equal((await wrong()).status, 401);
    assert.equal((await wrong()).status, 401);
    const blocked = await wrong();
    assert.equal(blocked.status, 429);
    assert.match(blocked.body.message, /Too many/);
    assert.ok(blocked.headers.get("ratelimit") || blocked.headers.get("ratelimit-limit") || blocked.headers.get("retry-after"));
  });

  it("limits signups (3 per window; one was used above)", async () => {
    const mk = (n) => t.call("POST", "/auth/signup", { body: { name: "N", email: `n${n}@s.com`, password: "secret1" } });
    assert.equal((await mk(1)).status, 200);
    assert.equal((await mk(2)).status, 200);
    assert.equal((await mk(3)).status, 429);
  });

  it("limits support messages", async () => {
    const send = () => t.call("POST", "/support", { body: { email: "a@a.com", message: "hi" } });
    assert.equal((await send()).status, 200);
    assert.equal((await send()).status, 200);
    assert.equal((await send()).status, 429);
  });

  it("does not limit normal API use", async () => {
    for (let i = 0; i < 15; i++) assert.equal((await t.call("GET", "/teachers")).status, 200);
  });
});
