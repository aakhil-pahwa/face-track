import { Router, type IRouter } from "express";
import { db, attendanceTable, usersTable, settingsTable } from "@workspace/db";
import { eq, and, gte, lte } from "drizzle-orm";
import {
  ListAttendanceQueryParams,
  MarkCheckInBody,
  MarkCheckOutBody,
  GetAttendanceReportQueryParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

function getTodayDate() {
  return new Date().toISOString().split("T")[0];
}

function formatAttendance(
  a: typeof attendanceTable.$inferSelect,
  user?: typeof usersTable.$inferSelect | null
) {
  return {
    id: a.id,
    userId: a.userId,
    date: a.date,
    checkInTime: a.checkInTime ?? null,
    checkOutTime: a.checkOutTime ?? null,
    status: a.status,
    userName: user?.name ?? null,
    userRole: user?.role ?? null,
  };
}

router.get("/attendance", async (req, res): Promise<void> => {
  const parsed = ListAttendanceQueryParams.safeParse(req.query);

  const records = await db
    .select({
      attendance: attendanceTable,
      user: usersTable,
    })
    .from(attendanceTable)
    .leftJoin(usersTable, eq(attendanceTable.userId, usersTable.id));

  let filtered = records;
  if (parsed.success) {
    if (parsed.data.date) {
      filtered = filtered.filter((r) => r.attendance.date === parsed.data.date);
    }
    if (parsed.data.userId) {
      filtered = filtered.filter((r) => r.attendance.userId === Number(parsed.data.userId));
    }
    if (parsed.data.role) {
      filtered = filtered.filter((r) => r.user?.role === parsed.data.role);
    }
    if (parsed.data.startDate) {
      filtered = filtered.filter((r) => r.attendance.date >= parsed.data.startDate!);
    }
    if (parsed.data.endDate) {
      filtered = filtered.filter((r) => r.attendance.date <= parsed.data.endDate!);
    }
  }

  res.json(filtered.map((r) => formatAttendance(r.attendance, r.user)));
});

router.get("/attendance/today", async (req, res): Promise<void> => {
  const today = getTodayDate();

  const records = await db
    .select({
      attendance: attendanceTable,
      user: usersTable,
    })
    .from(attendanceTable)
    .leftJoin(usersTable, eq(attendanceTable.userId, usersTable.id))
    .where(eq(attendanceTable.date, today));

  const allUsers = await db.select().from(usersTable).where(eq(usersTable.isActive, true));
  const presentUserIds = new Set(records.map((r) => r.attendance.userId));
  const absentList = allUsers.filter((u) => !presentUserIds.has(u.id));

  const teachers = records.filter((r) => r.user?.role === "teacher");
  const students = records.filter((r) => r.user?.role === "student");
  const late = records.filter((r) => r.attendance.status === "late");

  const recentCheckins = [...records]
    .sort((a, b) => {
      const aTime = a.attendance.checkInTime ?? "";
      const bTime = b.attendance.checkInTime ?? "";
      return bTime.localeCompare(aTime);
    })
    .slice(0, 10)
    .map((r) => formatAttendance(r.attendance, r.user));

  res.json({
    date: today,
    totalPresent: records.length,
    totalTeachers: teachers.length,
    totalStudents: students.length,
    totalLate: late.length,
    absentList: absentList.map((u) => ({
      id: u.id,
      name: u.name,
      role: u.role,
      idNumber: u.idNumber,
      photo: u.photo ?? null,
      isActive: u.isActive,
      registeredDate: u.registeredDate.toISOString(),
      faceDescriptor: u.faceDescriptor ?? null,
    })),
    recentCheckins,
  });
});

router.post("/attendance/checkin", async (req, res): Promise<void> => {
  const parsed = MarkCheckInBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const today = getTodayDate();
  const now = new Date().toTimeString().slice(0, 8);

  // Check for duplicate
  const existing = await db
    .select()
    .from(attendanceTable)
    .where(and(eq(attendanceTable.userId, parsed.data.userId), eq(attendanceTable.date, today)));

  if (existing.length > 0) {
    res.status(409).json({ error: "Already checked in today" });
    return;
  }

  // Determine if late based on settings
  const [settings] = await db.select().from(settingsTable).limit(1);
  let status: "present" | "late" = "present";
  if (settings) {
    const [startH, startM] = settings.schoolStartTime.split(":").map(Number);
    const lateThreshold = startH * 60 + startM + settings.lateThresholdMinutes;
    const [nowH, nowM] = now.split(":").map(Number);
    const nowMins = nowH * 60 + nowM;
    if (nowMins > lateThreshold) status = "late";
  }

  const [record] = await db
    .insert(attendanceTable)
    .values({
      userId: parsed.data.userId,
      date: today,
      checkInTime: now,
      status,
    })
    .returning();

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, parsed.data.userId));

  res.status(201).json(formatAttendance(record, user));
});

router.post("/attendance/checkout", async (req, res): Promise<void> => {
  const parsed = MarkCheckOutBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const today = getTodayDate();
  const now = new Date().toTimeString().slice(0, 8);

  const [existing] = await db
    .select()
    .from(attendanceTable)
    .where(and(eq(attendanceTable.userId, parsed.data.userId), eq(attendanceTable.date, today)));

  if (!existing) {
    res.status(404).json({ error: "No check-in found for today" });
    return;
  }

  const [record] = await db
    .update(attendanceTable)
    .set({ checkOutTime: now })
    .where(eq(attendanceTable.id, existing.id))
    .returning();

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, parsed.data.userId));

  res.json(formatAttendance(record, user));
});

router.get("/attendance/report", async (req, res): Promise<void> => {
  const parsed = GetAttendanceReportQueryParams.safeParse(req.query);

  const records = await db
    .select({
      attendance: attendanceTable,
      user: usersTable,
    })
    .from(attendanceTable)
    .leftJoin(usersTable, eq(attendanceTable.userId, usersTable.id));

  let filtered = records;
  if (parsed.success) {
    if (parsed.data.startDate) {
      filtered = filtered.filter((r) => r.attendance.date >= parsed.data.startDate!);
    }
    if (parsed.data.endDate) {
      filtered = filtered.filter((r) => r.attendance.date <= parsed.data.endDate!);
    }
    if (parsed.data.role) {
      filtered = filtered.filter((r) => r.user?.role === parsed.data.role);
    }
  }

  res.json(
    filtered.map((r) => {
      let totalHours: number | null = null;
      if (r.attendance.checkInTime && r.attendance.checkOutTime) {
        const [inH, inM] = r.attendance.checkInTime.split(":").map(Number);
        const [outH, outM] = r.attendance.checkOutTime.split(":").map(Number);
        totalHours = Math.round(((outH * 60 + outM - (inH * 60 + inM)) / 60) * 100) / 100;
      }
      return {
        userId: r.attendance.userId,
        userName: r.user?.name ?? "Unknown",
        userRole: r.user?.role ?? "unknown",
        idNumber: r.user?.idNumber ?? "",
        date: r.attendance.date,
        checkInTime: r.attendance.checkInTime ?? null,
        checkOutTime: r.attendance.checkOutTime ?? null,
        status: r.attendance.status,
        totalHours,
      };
    })
  );
});

export default router;
