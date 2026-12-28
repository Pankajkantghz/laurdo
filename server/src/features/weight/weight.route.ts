import { Router } from "express";
import { z } from "zod";
import { isAuth } from "../../api/middlewares/isAuth";
import { getAuthenticatedUserId } from "../../api/utils/request.js";
import { dateSchema } from "../../api/schemas/date.schema.js";
import { dateKeyInTimeZone, dateKeyToUtcDate, utcDateKey } from "../../utils/date.js";
import { prisma } from "../../loaders/prisma.js";

const input = z.object({
  date: dateSchema,
  weightKg: z.number().finite().min(20).max(400),
  photo: z.string().max(85000).optional(),
}).strict();

// An older deployed database may not have the weight history migration yet.
const weightTableUnavailable = (error: unknown): boolean => {
  if (!error || typeof error !== "object") return false;
  const detail = error as { code?: string; message?: string; meta?: unknown };
  const description = `${detail.message ?? ""} ${JSON.stringify(detail.meta ?? "")}`;
  return (detail.code === "P2021" || detail.code === "P2010") &&
    /weight_entries/i.test(description) &&
    (detail.code === "P2021" || /42P01|does not exist/i.test(description));
};

export default (app: Router) => {
  const route = Router();
  app.use("/weights", route);
  route.get("/", isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res); if (!userId) return;
      const rows = await prisma.$queryRaw<Array<{ id: string; date: Date; weightKg: number; hasPhoto: boolean }>>`
        SELECT id, date, weight_kg AS "weightKg", (photo IS NOT NULL) AS "hasPhoto"
        FROM weight_entries WHERE user_id = ${userId} ORDER BY date DESC LIMIT 5000`;
      res.setHeader("Cache-Control", "no-store");
      res.json({ data: rows.map(row => ({ ...row, date: utcDateKey(row.date) })) });
    } catch (error) {
      if (weightTableUnavailable(error)) { res.status(503).json({ message: "Weight history requires a database update. Please contact the app administrator." }); return; }
      next(error);
    }
  });
  route.put("/", isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res); if (!userId) return;
      const parsed = input.safeParse(req.body);
      if (!parsed.success) { res.status(400).json({ message: "Enter a valid date and weight between 20 and 400 kg." }); return; }
      const { date, weightKg, photo } = parsed.data;
      if (date > dateKeyInTimeZone(new Date(), req.get("X-Time-Zone"))) {
        res.status(400).json({ message: "Weight cannot be logged in the future." }); return;
      }
      let bytes: Buffer | undefined;
      if (photo !== undefined) {
        if (!/^[A-Za-z0-9+/]+={0,2}$/.test(photo)) { res.status(400).json({ message: "Invalid photo." }); return; }
        bytes = Buffer.from(photo, "base64");
        if (bytes.length > 63000 || bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8 ||
          bytes[bytes.length - 2] !== 0xff || bytes[bytes.length - 1] !== 0xd9) {
          res.status(400).json({ message: "Use a JPEG photo smaller than 63 KB." }); return;
        }
      }
      const result = await prisma.$transaction(async tx => {
        await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
        const day = dateKeyToUtcDate(date);
        const entry = await tx.weightEntry.upsert({
          where: { userId_date: { userId, date: day } },
          create: { userId, date: day, weightKg, ...(bytes ? { photo: new Uint8Array(bytes) } : {}) },
          update: { weightKg, ...(bytes ? { photo: new Uint8Array(bytes) } : {}) },
          select: { id: true, date: true, weightKg: true },
        });
        const latest = await tx.weightEntry.findFirstOrThrow({ where: { userId }, orderBy: { date: "desc" }, select: { weightKg: true } });
        const user = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { targetWeightKg: true, goalStartWeightKg: true } });
        await tx.user.update({ where: { id: userId }, data: { weightKg: latest.weightKg,
          ...(user.targetWeightKg && user.goalStartWeightKg === null ? { goalStartWeightKg: latest.weightKg } : {}) } });
        return { entry: { ...entry, date: utcDateKey(entry.date) }, currentWeightKg: latest.weightKg };
      });
      res.setHeader("Cache-Control", "no-store"); res.json({ data: result });
    } catch (error) {
      if (weightTableUnavailable(error)) { res.status(503).json({ message: "Weight history requires a database update. Please contact the app administrator." }); return; }
      next(error);
    }
  });
  route.get("/:id/photo", isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res); if (!userId) return;
      const id = z.uuid().safeParse(req.params.id);
      if (!id.success) { res.status(400).json({ message: "Invalid entry ID." }); return; }
      const entry = await prisma.weightEntry.findFirst({ where: { id: id.data, userId }, select: { photo: true } });
      if (!entry?.photo) { res.status(404).json({ message: "Photo not found." }); return; }
      res.setHeader("Cache-Control", "no-store"); res.json({ data: { photo: `data:image/jpeg;base64,${Buffer.from(entry.photo).toString("base64")}` } });
    } catch (error) { next(error); }
  });
};
