import { Router, type IRouter } from "express";
import { db, attendanceTable, usersTable, securityLogsTable } from "@workspace/db";
import { eq, gte, and } from "drizzle-orm";

const router: IRouter = Router();

function getTodayDate() {
  return new Date().toISOString().split("T")[0];
}

function getDateDaysAgo(days: number) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().split("T")[0];
}

router.get("/dashboard/stats", async (req, res): Promise<void> => {
  const today = getTodayDate();
  const sevenDaysAgo = getDateDaysAgo(6);

  const [allUsers, todayAttendance, allSecurityLogs, todaySecurityLogs, recentAttendance] =
    await Promise.all([
      db.select().from(usersTable),
      db.select({ a: attendanceTable, u: usersTable })
        .from(attendanceTable)
        .leftJoin(usersTable, eq(attendanceTable.userId, usersTable.id))
        .where(eq(attendanceTable.date, today)),
      db.select().from(securityLogsTable),
      db.select().from(securityLogsTable).where(
        and(
          eq(securityLogsTable.status, "unknown"),
          gte(securityLogsTable.timestamp, new Date(today + "T00:00:00Z"))
        )
      ),
      db.select({ a: attendanceTable, u: usersTable })
        .from(attendanceTable)
        .leftJoin(usersTable, eq(attendanceTable.userId, usersTable.id))
        .where(gte(attendanceTable.date, sevenDaysAgo)),
    ]);

  const totalTeachers = allUsers.filter((u) => u.role === "teacher").length;
  const totalStudents = allUsers.filter((u) => u.role === "student").length;
  const todayTeachers = todayAttendance.filter((r) => r.u?.role === "teacher").length;
  const todayStudents = todayAttendance.filter((r) => r.u?.role === "student").length;

  // Build weekly attendance chart
  const weeklyMap: Record<string, number> = {};
  for (let i = 6; i >= 0; i--) {
    weeklyMap[getDateDaysAgo(i)] = 0;
  }
  for (const r of recentAttendance) {
    if (weeklyMap[r.a.date] !== undefined) {
      weeklyMap[r.a.date]++;
    }
  }
  const weeklyAttendance = Object.entries(weeklyMap).map(([date, count]) => ({ date, count }));

  const recentActivity = [...todayAttendance]
    .sort((a, b) => {
      const aTime = a.a.checkInTime ?? "";
      const bTime = b.a.checkInTime ?? "";
      return bTime.localeCompare(aTime);
    })
    .slice(0, 5)
    .map((r) => ({
      id: r.a.id,
      userId: r.a.userId,
      date: r.a.date,
      checkInTime: r.a.checkInTime ?? null,
      checkOutTime: r.a.checkOutTime ?? null,
      status: r.a.status,
      userName: r.u?.name ?? null,
      userRole: r.u?.role ?? null,
    }));

  res.json({
    todayPresent: todayAttendance.length,
    todayTeachers,
    todayStudents,
    totalRegistered: allUsers.length,
    totalTeachers,
    totalStudents,
    securityAlertsToday: todaySecurityLogs.length,
    securityAlertsTotal: allSecurityLogs.filter((l) => l.status === "unknown").length,
    weeklyAttendance,
    recentActivity,
  });
});

export default router;
