import { Router, type IRouter } from "express";
import { db, securityLogsTable, usersTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { ListSecurityLogsQueryParams, CreateSecurityLogBody } from "@workspace/api-zod";

const router: IRouter = Router();

function formatLog(log: typeof securityLogsTable.$inferSelect) {
  return {
    id: log.id,
    timestamp: log.timestamp.toISOString(),
    snapshot: log.snapshot ?? null,
    status: log.status,
    userId: log.userId ?? null,
    notes: log.notes ?? null,
  };
}

router.get("/security-logs", async (req, res): Promise<void> => {
  const parsed = ListSecurityLogsQueryParams.safeParse(req.query);

  const logs = await db
    .select()
    .from(securityLogsTable)
    .orderBy(desc(securityLogsTable.timestamp));

  let filtered = logs;
  if (parsed.success) {
    if (parsed.data.status) {
      filtered = filtered.filter((l) => l.status === parsed.data.status);
    }
    if (parsed.data.limit) {
      filtered = filtered.slice(0, Number(parsed.data.limit));
    }
  }

  res.json(filtered.map(formatLog));
});

router.post("/security-logs", async (req, res): Promise<void> => {
  const parsed = CreateSecurityLogBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [log] = await db
    .insert(securityLogsTable)
    .values({
      snapshot: parsed.data.snapshot ?? null,
      status: parsed.data.status,
      userId: parsed.data.userId ?? null,
      notes: parsed.data.notes ?? null,
    })
    .returning();

  res.status(201).json(formatLog(log));
});

export default router;
