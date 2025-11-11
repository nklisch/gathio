import { defineConfig } from "cypress";
import fs from "fs";
import toml from "toml";

// Read the port from the config file
let port = "3000"; // default
try {
  const config = toml.parse(fs.readFileSync("./config/config.toml", "utf-8"));
  port = config.general?.port || "3000";
} catch (_error) {
  console.warn("Could not read config.toml, using default port 3000");
}

export default defineConfig({
  e2e: {
    baseUrl: `http://localhost:${port}`,
    setupNodeEvents(/*on, config*/) {
      // implement node event listeners here
    },
  },
});
