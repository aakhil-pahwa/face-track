import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const securityLogsTable = pgTable("security_logs", {
  id: serial("id").primaryKey(),
  timestamp: timestamp("timestamp", { withTimezone: true }).notNull().defaultNow(),
  snapshot: text("snapshot"),
  status: text("status", { enum: ["known", "unknown"] }).notNull(),
  userId: integer("user_id").references(() => usersTable.id, { onDelete: "set null" }),
  notes: text("notes"),
});

export const insertSecurityLogSchema = createInsertSchema(securityLogsTable).omit({ id: true, timestamp: true });
export type InsertSecurityLog = z.infer<typeof insertSecurityLogSchema>;
export type SecurityLog = typeof securityLogsTable.$inferSelect;
