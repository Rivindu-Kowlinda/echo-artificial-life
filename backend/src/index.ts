import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { startServer } from "./server";

const port = Number(process.env.PORT ?? 3001);
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw new Error("Invalid PORT.");
const dataDir = process.env.ECHO_DATA_DIR
  ? resolve(process.env.ECHO_DATA_DIR)
  : fileURLToPath(new URL("../data", import.meta.url));
const backend = await startServer({
  port,
  dataDir,
  origins: process.env.ECHO_FRONTEND_ORIGINS?.split(","),
});
console.log(`ECHO backend: http://127.0.0.1:${backend.port}`);
console.log(`Local data: ${dataDir}`);
console.log(
  "The world runs independently of the frontend. Ctrl+C saves and stops it.",
);
let stopping = false;
for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.on(signal, async () => {
    if (stopping) return;
    stopping = true;
    try {
      await backend.close();
      process.exit(0);
    } catch (error) {
      console.error(error);
      process.exit(1);
    }
  });
