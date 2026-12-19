// Makes sure backend/.env exists and has a strong JWT_SECRET.
// Run directly with:  npm run gen-secret      (also called by `npm run db:setup`)
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const BAD = ["change-this", "changeme", "your-secret"];
const isGood = (s) => s.length >= 32 && !BAD.some((b) => s.toLowerCase().includes(b));

function ensureEnv(dir = path.join(__dirname, "..")) {
  const envPath = path.join(dir, ".env"), examplePath = path.join(dir, ".env.example");
  let text = fs.existsSync(envPath) ? fs.readFileSync(envPath, "utf8")
    : fs.existsSync(examplePath) ? fs.readFileSync(examplePath, "utf8") : "";
  const created = !fs.existsSync(envPath);
  const m = text.match(/^JWT_SECRET=(.*)$/m);
  if (m && isGood(m[1].trim())) {
    if (created) fs.writeFileSync(envPath, text);
    return { changed: created, created };
  }
  const secret = crypto.randomBytes(48).toString("hex");
  text = m ? text.replace(/^JWT_SECRET=.*$/m, `JWT_SECRET=${secret}`) : `${text.replace(/\s*$/, "\n")}JWT_SECRET=${secret}\n`;
  fs.writeFileSync(envPath, text);
  return { changed: true, created };
}

module.exports = { ensureEnv };

if (require.main === module) {
  const r = ensureEnv();
  console.log(r.changed ? "Done: a new random JWT_SECRET was saved in backend/.env. Restart the backend." : "backend/.env already has a strong JWT_SECRET.");
}
