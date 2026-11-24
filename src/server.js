import app from "./app.js";
import { env } from "./config/env.js";
import { connectToDatabase, disconnectFromDatabase } from "./database/mongo.js";

const start = async () => {
  await connectToDatabase();

  const server = app.listen(env.port, () => {
    console.log(
      `[server] FixMate API listening on http://localhost:${env.port} (${env.nodeEnv})`,
    );
    console.log(`[server] Health check: http://localhost:${env.port}/api/health`);
  });

  const shutdown = async (signal) => {
    console.log(`\n[server] ${signal} received, shutting down...`);
    server.close(async () => {
      await disconnectFromDatabase();
      console.log("[server] Shutdown complete");
      process.exit(0);
    });

    // Force exit if connections do not close in time.
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
};

process.on("unhandledRejection", (reason) => {
  console.error("[server] Unhandled rejection:", reason);
});

start().catch((error) => {
  console.error("[server] Failed to start:", error);
  process.exit(1);
});
