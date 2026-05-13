import { pgTable, text, serial, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const settingsTable = pgTable("settings", {
  id: serial("id").primaryKey(),
  schoolName: text("school_name").notNull().default("My School"),
  schoolStartTime: text("school_start_time").notNull().default("08:00"),
  schoolEndTime: text("school_end_time").notNull().default("15:00"),
  lateThresholdMinutes: integer("late_threshold_minutes").notNull().default(15),
});

export const insertSettingsSchema = createInsertSchema(settingsTable).omit({ id: true });
export type InsertSettings = z.infer<typeof insertSettingsSchema>;
export type Settings = typeof settingsTable.$inferSelect;
