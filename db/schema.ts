import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const feedback = sqliteTable("feedback", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  sourceSection: text("source_section", { enum: ["C", "D", "E"] }).notNull(),
  targetSection: text("target_section", { enum: ["C", "D", "E"] }).notNull(),
  rating: integer("rating"),
  assessmentChecking: integer("assessment_checking"),
  evaluationQuality: integer("evaluation_quality"),
  timeManagement: integer("time_management"),
  replySpeed: integer("reply_speed"),
  fairness: integer("fairness"),
  communicationQuality: integer("communication_quality"),
  comment: text("comment"),
  submittedAt: text("submitted_at"),
});
