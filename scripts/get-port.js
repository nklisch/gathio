#!/usr/bin/env node
import fs from "fs";
import toml from "toml";

try {
  const config = toml.parse(fs.readFileSync("./config/config.toml", "utf-8"));
  const port = config.general?.port || "3000";
  process.stdout.write(port);
} catch (_error) {
  process.stdout.write("3000");
}
