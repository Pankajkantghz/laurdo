import { Router } from "express";
import { z } from "zod";
import { isAuth } from "../../api/middlewares/isAuth";
import { indexSharedExercise } from "../exercises/exercise.service.js";
import { prisma } from "../../loaders/prisma";
import { adminAnalytics, adminActivityHistory, isAdminUser, recordActiveDay } from "./admin.service";
import { authenticateToken } from "../auth/auth.service";
import { sessionToken } from "../../api/middlewares/session";

const text = z.string().trim().min(1).max(200);
const contentSchema = z.object({
  title: text, activityType: z.enum(["GYM", "RUN", "CYCLING", "WALK", "SWIMMING", "HIKING", "ROWING", "YOGA", "OTHER"]), level: z.enum(["Beginner", "Intermediate", "Advanced"]),
  goal: text, description: z.string().trim().min(1).max(1000), schedule: z.string().max(1000),
  phases: z.array(z.object({ weeks: text, focus: z.string().max(1000) })).max(30).optional(),
  sources: z.array(z.object({ title: text, url: z.url().refine(url => /^https?:\/\//.test(url), "Use an HTTP or HTTPS URL") })).max(20).optional(),
  rules: z.array(z.string().trim().min(1).max(1000)).max(20),
  days: z.array(z.object({ day: z.number().int().min(1).max(7), title: text, note: z.string().max(1000).optional(), exercises: z.array(z.object({ name: text, sets: z.string().max(20).regex(/^[1-9]\d*(?:[–-][1-9]\d*)?$/), reps: z.string().trim().min(1).max(100), rest: z.number().int().min(0).max(3600), note: z.string().max(1000).optional(), unit: z.enum(["sec", "m", "rounds"]).optional() })).min(1).max(30) })).min(1).max(7),
}).superRefine((value, ctx) => { if (new Set(value.days.map(day => day.day)).size !== value.days.length) ctx.addIssue({ code: "custom", message: "Training days must be unique" }); });
const inputSchema = z.object({ published: z.boolean(), content: contentSchema });
/** Administrative data is available only after the route verifies the authenticated user has admin access. */
export default (app: Router) => {
  const router = Router();
  app.use("/admin", router);
  router.use(isAuth);
  router.get("/access", async (req, res, next) => { try { res.json({ data: { isAdmin: await isAdminUser(req.auth!.userId) } }); } catch (error) { next(error); } });
  router.use(async (req, res, next) => { try { if (!await isAdminUser(req.auth!.userId)) { res.status(403).json({ message: "Administrator access required" }); return; } next(); } catch (error) { next(error); } });
  router.post("/exercises", async (req, res, next) => { try {
    const input = z.object({ name: z.string().trim().min(1).max(120), description: z.string().trim().max(500).optional(), category: z.enum(["CHEST", "SHOULDER", "BACK", "LEG", "BICEPS", "TRICEPS", "GLUTES", "ABS", "FOREARMS", "CARDIO", "FLEXIBILITY", "OTHER"]) }).parse(req.body);
    const exercise = await prisma.$transaction(async tx => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(73182026)`;
      const existing = await tx.exercise.findFirst({ where: { userId: null, name: { equals: input.name, mode: "insensitive" } }, select: { id: true } });
      return existing ? null : tx.exercise.create({ data: { userId: null, name: input.name, description: input.description || null, category: input.category } });
    });
    if (!exercise) { res.status(409).json({ message: "A shared exercise with this name already exists." }); return; }
    void indexSharedExercise(exercise);
    res.status(201).json({ data: exercise });
  } catch (error) { next(error); } });
  router.get("/analytics", async (_req, res, next) => { try { res.json({ data: await adminAnalytics() }); } catch (error) { next(error); } });
  router.get("/analytics/activity", async (req, res, next) => { try {
    const range = z.enum(["week", "month", "year", "all"]).parse(req.query.range ?? "month");
    res.json({ data: await adminActivityHistory(range) });
  } catch (error) { next(error); } });
  router.get("/programs", async (_req, res, next) => { try { res.json({ data: await prisma.publishedProgram.findMany({ where: { archived: false }, orderBy: { createdAt: "desc" } }) }); } catch (error) { next(error); } });
  router.post("/programs", async (req, res, next) => { try { const data = inputSchema.parse(req.body); res.status(201).json({ data: await prisma.publishedProgram.create({ data }) }); } catch (error) { next(error); } });
  router.put("/programs/:id", async (req, res, next) => { try { const data = inputSchema.parse(req.body); const result = await prisma.publishedProgram.updateMany({ where: { id: String(req.params.id), archived: false }, data }); if (!result.count) { res.status(404).json({ message: "Program not found" }); return; } res.json({ data: { id: req.params.id } }); } catch (error) { next(error); } });
  router.delete("/programs/:id", async (req, res, next) => { try { const result = await prisma.publishedProgram.updateMany({ where: { id: String(req.params.id), archived: false }, data: { archived: true, published: false } }); if (!result.count) { res.status(404).json({ message: "Program not found" }); return; } res.status(204).end(); } catch (error) { next(error); } });
  app.get("/programs", isAuth, async (_req, res, next) => { try {
    const rows = await prisma.publishedProgram.findMany({ orderBy: { createdAt: "desc" } });
    res.json({ data: rows.filter(row => row.published && !row.archived).map(row => ({ ...(row.content as object), id: row.id })), managedIds: rows.map(row => row.id) });
  } catch (error) { next(error); } });
  app.post("/analytics/visit", async (req, res, next) => {
    try {
      const { sessionId } = z.object({ sessionId: z.uuid() }).parse(req.body);
      const token = sessionToken(req);
      let userId: string | null = null;
      if (token) { try { userId = (await authenticateToken(token)).auth.userId; } catch { res.status(401).json({ message: "Unauthorized" }); return; } }
      await prisma.appVisit.createMany({ data: [{ id: sessionId, userId }], skipDuplicates: true });
      if (userId) await prisma.appVisit.updateMany({ where: { id: sessionId }, data: { userId } });
      if (userId) await recordActiveDay(userId);
      res.status(204).end();
    } catch (error) { next(error); }
  });
};
