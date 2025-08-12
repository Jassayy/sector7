const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 3001;

// Security middleware
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// Rate limiting
const limiter = rateLimit({
     windowMs: 15 * 60 * 1000, // 15 minutes
     max: 100, // limit each IP to 100 requests per windowMs
     message: "Too many requests from this IP, please try again later.",
});
app.use(limiter);

// Health check endpoint
app.get("/health", (req, res) => {
     res.json({
          status: "OK",
          timestamp: new Date().toISOString(),
          service: "Sector7 Gaming API",
     });
});

// Import routes
const purchaseRoutes = require("./routes/purchase");
const matchRoutes = require("./routes/match");
const balanceRoutes = require("./routes/balance");

// Use routes
app.use("/purchase", purchaseRoutes);
app.use("/match", matchRoutes);
app.use("/balance", balanceRoutes);

// Error handling middleware
app.use((err, req, res, next) => {
     console.error(err.stack);
     res.status(500).json({
          error: "Something went wrong!",
          message:
               process.env.NODE_ENV === "development"
                    ? err.message
                    : "Internal server error",
     });
});

// 404 handler
app.use("*", (req, res) => {
     res.status(404).json({ error: "Endpoint not found" });
});

// Start server
app.listen(PORT, () => {
     console.log(`🚀 Sector7 Gaming API running on port ${PORT}`);
     console.log(`📊 Health check: http://localhost:${PORT}/health`);
     console.log(`🔗 Environment: ${process.env.NODE_ENV || "development"}`);
});

module.exports = app;
