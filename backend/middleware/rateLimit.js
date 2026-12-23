const rateLimit = require("express-rate-limit");

function make({ windowMs, limit }, extra = {}) {
  return rateLimit({
    windowMs, limit, standardHeaders: true, legacyHeaders: false,
    handler: (req, res) => res.status(429).json({ message: "Too many attempts. Please wait a few minutes and try again." }),
    ...extra,
  });
}

function createLimiters(config) {
  return {
    // only failed sign-ins count, so normal users are never locked out by logging in often
    signin: make(config.rateLimit.signin, { skipSuccessfulRequests: true }),
    signup: make(config.rateLimit.signup),
    support: make(config.rateLimit.support),
    forgotPassword: make(config.rateLimit.forgotPassword),
    resetPassword: make(config.rateLimit.resetPassword),
  };
}

module.exports = { createLimiters };
