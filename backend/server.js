require("dotenv").config();
const { loadConfig, ConfigError } = require("./config");
const { createPool, checkSchema } = require("./db");
const { createApp } = require("./app");

let config;
try {
  config = loadConfig();
} catch (e) {
  if (!(e instanceof ConfigError)) throw e;
  console.error("Cannot start. Fix your backend/.env file:\n" + e.message);
  process.exit(1);
}

const pool = createPool(config.db);

checkSchema(pool)
  .then(() => {
    const server = createApp({ config, pool }).listen(config.port, () => {
      console.log(`Merotutor API running on http://localhost:${config.port}`);
    });
    const shutdown = () => server.close(() => pool.end().finally(() => process.exit(0)));
    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
  })
  .catch((e) => {
    console.error("Cannot start:", e.message);
    console.error("1) Start MySQL in XAMPP  2) Run: npm run db:setup  (also after every update)  3) Check the values in .env");
    process.exit(1);
  });
