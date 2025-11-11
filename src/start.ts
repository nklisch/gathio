import app from "./app.js";
import { getConfig } from "./lib/config.js";
import { connectDatabase } from "./lib/database/client.js";

const config = getConfig();

// Set environment variables for Prisma
if (config.database.provider && config.database.url) {
    process.env.DATABASE_PROVIDER = config.database.provider;
    process.env.DATABASE_URL = config.database.url;
} else if (config.database.mongodb_url) {
    // Legacy MongoDB support
    process.env.DATABASE_PROVIDER = "mongodb";
    process.env.DATABASE_URL = config.database.mongodb_url;
} else {
    console.error("No database configuration found!");
    process.exit(1);
}

// Connect to database
await connectDatabase();

app.listen(config.general.port, () => {
    console.log(
        `Welcome to gathio! The app is now running on http://localhost:${config.general.port}`,
    );
});
