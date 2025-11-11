import mongoose from "mongoose";
import { addToLog } from "../src/helpers.ts";
import Event from "../src/models/Event.ts";

/**
 * Migration: Add RSVP Maybe and Reminders
 *
 * This migration:
 * 1. Sets all existing attendees without a status to "attending"
 * 2. Adds reminderJobs array to all events
 * 3. Adds reminderPreferences to all attendees (disabled by default)
 */

export async function up() {
  console.log("Starting migration: 001_add_rsvp_maybe_and_reminders");

  try {
    // Update all existing attendees to have status "attending" if they don't have one
    const attendeeStatusResult = await Event.updateMany(
      { "attendees.status": { $exists: false } },
      { $set: { "attendees.$[].status": "attending" } },
    );
    console.log(
      `✓ Updated ${attendeeStatusResult.matchedCount} events with attendee status`,
    );
    addToLog(
      "migration_001",
      "success",
      `Set status="attending" for existing attendees in ${attendeeStatusResult.matchedCount} events`,
    );

    // Add reminderJobs array to events that don't have it
    const reminderJobsResult = await Event.updateMany(
      { reminderJobs: { $exists: false } },
      { $set: { reminderJobs: [] } },
    );
    console.log(
      `✓ Added reminderJobs array to ${reminderJobsResult.matchedCount} events`,
    );
    addToLog(
      "migration_001",
      "success",
      `Added reminderJobs array to ${reminderJobsResult.matchedCount} events`,
    );

    // Add reminder preferences to attendees (disabled by default)
    const reminderPrefsResult = await Event.updateMany(
      { "attendees.reminderPreferences": { $exists: false } },
      {
        $set: {
          "attendees.$[].reminderPreferences": {
            enabled: false,
            timings: [],
          },
        },
      },
    );
    console.log(
      `✓ Added reminderPreferences to attendees in ${reminderPrefsResult.matchedCount} events`,
    );
    addToLog(
      "migration_001",
      "success",
      `Added reminderPreferences to attendees in ${reminderPrefsResult.matchedCount} events`,
    );

    console.log("Migration completed successfully!");
    return {
      success: true,
      attendeesUpdated: attendeeStatusResult.matchedCount,
      reminderJobsAdded: reminderJobsResult.matchedCount,
      reminderPrefsAdded: reminderPrefsResult.matchedCount,
    };
  } catch (error) {
    console.error("Migration failed:", error);
    addToLog(
      "migration_001",
      "error",
      `Migration failed: ${error instanceof Error ? error.message : String(error)}`,
    );
    throw error;
  }
}

export async function down() {
  console.log("Reverting migration: 001_add_rsvp_maybe_and_reminders");

  try {
    // Revert changes
    const result = await Event.updateMany(
      {},
      {
        $unset: {
          "attendees.$[].reminderPreferences": "",
          reminderJobs: "",
        },
      },
    );

    console.log(`✓ Reverted changes in ${result.matchedCount} events`);
    addToLog(
      "migration_001_revert",
      "success",
      `Reverted migration changes in ${result.matchedCount} events`,
    );

    console.log("Migration reverted successfully!");
    return { success: true, eventsReverted: result.matchedCount };
  } catch (error) {
    console.error("Migration revert failed:", error);
    addToLog(
      "migration_001_revert",
      "error",
      `Migration revert failed: ${error instanceof Error ? error.message : String(error)}`,
    );
    throw error;
  }
}

// If running directly
if (import.meta.url === `file://${process.argv[1]}`) {
  const command = process.argv[2] || "up";

  mongoose
    .connect(process.env.MONGODB_URL || "mongodb://localhost:27017/gathio")
    .then(async () => {
      console.log("Connected to MongoDB");

      if (command === "up") {
        await up();
      } else if (command === "down") {
        await down();
      } else {
        console.error(`Unknown command: ${command}`);
        console.log(
          "Usage: node 001_add_rsvp_maybe_and_reminders.js [up|down]",
        );
        process.exit(1);
      }

      await mongoose.connection.close();
      console.log("Disconnected from MongoDB");
      process.exit(0);
    })
    .catch((error) => {
      console.error("Failed to connect to MongoDB:", error);
      process.exit(1);
    });
}
