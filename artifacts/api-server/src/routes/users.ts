import { Router, type IRouter } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  ListUsersQueryParams,
  CreateUserBody,
  GetUserParams,
  UpdateUserParams,
  UpdateUserBody,
  DeleteUserParams,
  ToggleUserStatusParams,
  ToggleUserStatusBody,
  RecognizeFaceBody,
} from "@workspace/api-zod";

const router: IRouter = Router();

function formatUser(u: typeof usersTable.$inferSelect) {
  return {
    id: u.id,
    name: u.name,
    role: u.role,
    idNumber: u.idNumber,
    photo: u.photo ?? null,
    isActive: u.isActive,
    registeredDate: u.registeredDate.toISOString(),
    faceDescriptor: u.faceDescriptor ?? null,
  };
}

router.get("/users", async (req, res): Promise<void> => {
  const parsed = ListUsersQueryParams.safeParse(req.query);
  const users = await db.select().from(usersTable);

  let filtered = users;
  if (parsed.success && parsed.data.role) {
    filtered = filtered.filter((u) => u.role === parsed.data.role);
  }
  if (parsed.success && parsed.data.isActive !== undefined && parsed.data.isActive !== "") {
    const active = parsed.data.isActive === "true";
    filtered = filtered.filter((u) => u.isActive === active);
  }

  res.json(filtered.map(formatUser));
});

router.post("/users", async (req, res): Promise<void> => {
  const parsed = CreateUserBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [user] = await db
    .insert(usersTable)
    .values({
      name: parsed.data.name,
      role: parsed.data.role,
      idNumber: parsed.data.idNumber,
      photo: parsed.data.photo ?? null,
      faceDescriptor: parsed.data.faceDescriptor ?? null,
    })
    .returning();

  res.status(201).json(formatUser(user));
});

router.post("/users/recognize", async (req, res): Promise<void> => {
  const parsed = RecognizeFaceBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  let incomingDescriptor: number[];
  try {
    incomingDescriptor = JSON.parse(parsed.data.descriptor);
  } catch {
    res.status(400).json({ error: "Invalid descriptor format" });
    return;
  }

  const allUsers = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.isActive, true));

  const usersWithDescriptors = allUsers.filter((u) => u.faceDescriptor);

  if (usersWithDescriptors.length === 0) {
    res.json({ matched: false, user: null, distance: null });
    return;
  }

  let bestMatch: typeof usersTable.$inferSelect | null = null;
  let bestDistance = Infinity;

  for (const user of usersWithDescriptors) {
    let storedDescriptor: number[];
    try {
      storedDescriptor = JSON.parse(user.faceDescriptor!);
    } catch {
      continue;
    }

    if (storedDescriptor.length !== incomingDescriptor.length) continue;

    // Euclidean distance
    let sum = 0;
    for (let i = 0; i < storedDescriptor.length; i++) {
      const diff = storedDescriptor[i] - incomingDescriptor[i];
      sum += diff * diff;
    }
    const distance = Math.sqrt(sum);

    if (distance < bestDistance) {
      bestDistance = distance;
      bestMatch = user;
    }
  }

  const THRESHOLD = 0.6;
  if (bestMatch && bestDistance < THRESHOLD) {
    res.json({ matched: true, user: formatUser(bestMatch), distance: bestDistance });
  } else {
    res.json({ matched: false, user: null, distance: bestDistance === Infinity ? null : bestDistance });
  }
});

router.get("/users/:id", async (req, res): Promise<void> => {
  const params = GetUserParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, params.data.id));
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  res.json(formatUser(user));
});

router.patch("/users/:id", async (req, res): Promise<void> => {
  const params = UpdateUserParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateUserBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const updateData: Partial<typeof usersTable.$inferSelect> = {};
  if (parsed.data.name !== undefined) updateData.name = parsed.data.name;
  if (parsed.data.role !== undefined) updateData.role = parsed.data.role;
  if (parsed.data.idNumber !== undefined) updateData.idNumber = parsed.data.idNumber;
  if (parsed.data.photo !== undefined) updateData.photo = parsed.data.photo;
  if (parsed.data.faceDescriptor !== undefined) updateData.faceDescriptor = parsed.data.faceDescriptor;

  const [user] = await db
    .update(usersTable)
    .set(updateData)
    .where(eq(usersTable.id, params.data.id))
    .returning();

  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  res.json(formatUser(user));
});

router.delete("/users/:id", async (req, res): Promise<void> => {
  const params = DeleteUserParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [user] = await db
    .delete(usersTable)
    .where(eq(usersTable.id, params.data.id))
    .returning();

  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  res.sendStatus(204);
});

router.patch("/users/:id/status", async (req, res): Promise<void> => {
  const params = ToggleUserStatusParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = ToggleUserStatusBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [user] = await db
    .update(usersTable)
    .set({ isActive: parsed.data.isActive })
    .where(eq(usersTable.id, params.data.id))
    .returning();

  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  res.json(formatUser(user));
});

export default router;
