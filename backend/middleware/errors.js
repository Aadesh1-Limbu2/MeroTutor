// Express 4 does not catch rejected promises; this forwards them to the error handler.
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const notFound = (req, res) => res.status(404).json({ message: "Not found." });

const errorHandler = (err, req, res, _next) => {
  if (err.type === "entity.parse.failed") return res.status(400).json({ message: "Invalid JSON in the request." });
  if (err.type === "entity.too.large") return res.status(413).json({ message: "Request is too large." });
  console.error(err);
  res.status(500).json({
    message: process.env.NODE_ENV === "production"
      ? "Something went wrong on the server. Please try again later."
      : "Server error. Check the backend terminal for details.",
  });
};

module.exports = { asyncHandler, notFound, errorHandler };
