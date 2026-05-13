import { pgTable, text, serial, timestamp, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const usersTable = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  role: text("role", { enum: ["teacher", "student"] }).notNull(),
  idNumber: text("id_number").notNull().unique(),
  photo: text("photo"),
  faceDescriptor: text("face_descriptor"),
  isActive: boolean("is_active").notNull().default(true),
  registeredDate: timestamp("registered_date", { withTimezone: true }).notNull().defaultNow(),
});

export const insertUserSchema = createInsertSchema(usersTable).omit({ id: true, registeredDate: true });
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof usersTable.$inferSelect;
