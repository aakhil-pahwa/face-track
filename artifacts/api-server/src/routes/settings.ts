import { Router, type IRouter } from "express";
import { db, settingsTable } from "@workspace/db";
import { UpdateSettingsBody } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/settings", async (req, res): Promise<void> => {
  const [settings] = await db.select().from(settingsTable).limit(1);
  if (!settings) {
    // Return defaults
    res.json({
      schoolName: "My School",
      schoolStartTime: "08:00",
      schoolEndTime: "15:00",
      lateThresholdMinutes: 15,
    });
    return;
  }
  res.json({
    schoolName: settings.schoolName,
    schoolStartTime: settings.schoolStartTime,
    schoolEndTime: settings.schoolEndTime,
    lateThresholdMinutes: settings.lateThresholdMinutes,
  });
});

router.patch("/settings", async (req, res): Promise<void> => {
  const parsed = UpdateSettingsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [existing] = await db.select().from(settingsTable).limit(1);
  let settings;
  if (!existing) {
    const [inserted] = await db.insert(settingsTable).values({ ...parsed.data }).returning();
    settings = inserted;
  } else {
    const [updated] = await db
      .update(settingsTable)
      .set(parsed.data)
      .returning();
    settings = updated;
  }

  res.json({
    schoolName: settings.schoolName,
    schoolStartTime: settings.schoolStartTime,
    schoolEndTime: settings.schoolEndTime,
    lateThresholdMinutes: settings.lateThresholdMinutes,
  });
});

export default router;
