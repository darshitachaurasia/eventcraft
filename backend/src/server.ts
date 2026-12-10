import { createApp } from "./app.ts";
import { readEnv } from "./config/env.ts";

const { HOST, PORT } = readEnv(process.env);

createApp().listen(PORT, HOST, () => {
  console.info(`EventCraft API listening on ${HOST}:${PORT}`);
});
