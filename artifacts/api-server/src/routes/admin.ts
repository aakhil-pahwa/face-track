import { Router, type IRouter } from "express";
import bcrypt from "bcryptjs";
import { db, adminTable, settingsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "../lib/logger";

const router: IRouter = Router();

const COOKIE_NAME = "admin_session";
const COOKIE_MAX_AGE = 24 * 60 * 60 * 1000;

async function ensureAdminExists() {
  const existing = await db.select().from(adminTable).limit(1);
  if (existing.length === 0) {
    const hash = await bcrypt.hash("admin123", 10);
    await db.insert(adminTable).values({ username: "admin", passwordHash: hash });
    logger.info("Default admin created");
  }
}

async function ensureSettingsExist() {
  const existing = await db.select().from(settingsTable).limit(1);
  if (existing.length === 0) {
    await db.insert(settingsTable).values({});
    logger.info("Default settings created");
  }
}

ensureAdminExists().catch((e) => logger.error({ err: e }, "Failed to ensure admin"));
ensureSettingsExist().catch((e) => logger.error({ err: e }, "Failed to ensure settings"));

router.post("/admin/login", async (req, res): Promise<void> => {
  const { username, password } = req.body;
  if (!username || !password) {
    res.status(400).json({ error: "Username and password required" });
    return;
  }

  const [admin] = await db.select().from(adminTable).where(eq(adminTable.username, username));
  if (!admin) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  const valid = await bcrypt.compare(password, admin.passwordHash);
  if (!valid) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  res.cookie(COOKIE_NAME, admin.username, {
    maxAge: COOKIE_MAX_AGE,
    httpOnly: true,
    sameSite: "lax",
    signed: true,
  });

  res.json({ username: admin.username, loggedIn: true });
});

router.post("/admin/logout", async (req, res): Promise<void> => {
  res.clearCookie(COOKIE_NAME);
  res.json({ success: true });
});

router.get("/admin/me", async (req, res): Promise<void> => {
  const username = req.signedCookies?.[COOKIE_NAME];
  if (!username) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }
  res.json({ username, loggedIn: true });
});

router.patch("/admin/password", async (req, res): Promise<void> => {
  const username = req.signedCookies?.[COOKIE_NAME];
  if (!username) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) {
    res.status(400).json({ error: "Current and new password required" });
    return;
  }

  const [admin] = await db.select().from(adminTable).where(eq(adminTable.username, username));
  if (!admin) {
    res.status(404).json({ error: "Admin not found" });
    return;
  }

  const valid = await bcrypt.compare(currentPassword, admin.passwordHash);
  if (!valid) {
    res.status(400).json({ error: "Current password is incorrect" });
    return;
  }

  const hash = await bcrypt.hash(newPassword, 10);
  await db.update(adminTable).set({ passwordHash: hash }).where(eq(adminTable.id, admin.id));

  res.json({ success: true });
});

export default router;
