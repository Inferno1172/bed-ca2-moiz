/**
 * Global Error Handler Middleware
 */
module.exports = (err, req, res, next) => {
  console.error("Global Error Handler:", err);

  const status = err.status || 500;
  const message = err.message || "Internal server error.";

  // Handle Supabase/Postgres specific errors if needed
  if (err.code === "23505") { // Unique violation
    return res.status(409).json({ message: "Resource already exists (Duplicate entry)." });
  }

  res.status(status).json({ message });
};
