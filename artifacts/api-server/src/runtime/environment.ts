import { DB } from "./database";

// Server-only environment. Never serialize this object to the browser.
export const env = {
  ...process.env,
  DB,
  PULSEGAY_SESSION_SECRET: process.env.PULSEGAY_SESSION_SECRET ?? process.env.SESSION_SECRET,
};
