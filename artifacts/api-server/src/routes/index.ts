import { Router, type IRouter } from "express";
import healthRouter from "./health";
import adminRouter from "./admin";
import usersRouter from "./users";
import attendanceRouter from "./attendance";
import securityRouter from "./security";
import dashboardRouter from "./dashboard";
import settingsRouter from "./settings";

const router: IRouter = Router();

router.use(healthRouter);
router.use(adminRouter);
router.use(usersRouter);
router.use(attendanceRouter);
router.use(securityRouter);
router.use(dashboardRouter);
router.use(settingsRouter);

export default router;
