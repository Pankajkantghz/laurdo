import { NextFunction, Request, Response, Router } from "express";
import { z } from "zod";
import { prisma } from "../../loaders/prisma.js";
import { onboardingPreferencesSchema } from "../../constants/onboarding-preferences.js";
import { trainingPreferencesSchema } from "../../constants/training-preferences.js";

import { validate } from "../../api/middlewares/validate";
import {
  loginUser,
  logoutToken,
  registerUser,
} from "./auth.service";
import { isAuth } from "../../api/middlewares/isAuth";
import { AVATAR_IDS } from "../../constants/avatars";
import { handleAuthError } from "../../utils/handleAuthError";
import { currentTarget, targetTableUnavailable } from "../nutrition/target-snapshots.service.js";
import { calculateNutrition } from "../nutrition/nutrition-calculation.service.js";
import { updateProfile, getProfile } from "./profile.service.js";
import { clearSessionCookie, setSessionCookie } from "../../api/middlewares/session";

const registerSchema = z.object({
  email: z.email().max(254),
  password: z
    .string()
    .max(128)
    .min(6, "Password must be at least 6 characters")
    .regex(/[A-Z]/, "At least one uppercase letter required")
    .regex(/[a-z]/, "At least one lowercase letter required")
    .regex(/[0-9]/, "At least one number required")
    .regex(/[^A-Za-z0-9]/, "At least one special character required"),
  name: z.string().trim().min(1).max(100),
  avatarId: z.enum(AVATAR_IDS).optional(),
});

const loginSchema = z.object({
  email: z.email().max(254),
  password: z.string().min(1).max(1024),
});

const route = Router();
export const authRouter = route;

/** Account routes handle session creation and profile preferences. Session and CSRF protection remain in the API middleware. */
export default (app: Router) => {
  app.use("/auth", route);
  route.get("/me", isAuth, async (req, res, next) => {
    try {
      const userId = req.auth?.userId;
      if (!userId) { res.status(401).json({ message: "Unauthorized" }); return; }
      res.json({ data: await getProfile(userId) });
    } catch (error) { next(error); }
  });

  route.patch("/me/language", isAuth, async (req, res, next) => {
    try {
      const userId = req.auth?.userId;
      if (!userId) { res.status(401).json({ message: "Unauthorized" }); return; }
      const { preferredLanguage } = z.object({ preferredLanguage: z.enum(["en", "hi", "es", "pt-BR", "ja", "de", "fr", "ko", "zh-CN", "ar", "id", "ru"]) }).parse(req.body);
      const user = await prisma.user.update({ where: { id: userId }, data: { preferredLanguage }, select: { preferredLanguage: true } });
      res.json({ data: user });
    } catch (error) { next(error); }
  });

  route.get("/me/nutrition-suggestion", isAuth, async (req, res, next) => {
    try { const userId = req.auth?.userId; if (!userId) { res.status(401).json({ message: "Unauthorized" }); return; }
      res.setHeader("Cache-Control", "no-store");
      const snapshot = await currentTarget(userId).catch(error => {
        if (targetTableUnavailable(error)) return null;
        throw error;
      });
      if (snapshot) {
        const input = snapshot.inputs as unknown as { sexAtBirth: string };
        const details = snapshot.details as unknown as { warnings: string[]; calculation: { adjustmentKcal: number } };
        res.json({ data: { bmr: snapshot.bmr, tdee: snapshot.tdee, activityFactor: snapshot.activityMultiplier,
          goal: snapshot.goalType === "cut" ? "LOSE" : snapshot.goalType === "bulk" ? "GAIN" : "MAINTAIN",
          adjustment: details.calculation.adjustmentKcal, adjusted: details.calculation.adjustmentKcal !== 0,
          note: ["Saved target snapshot.", ...details.warnings].join(" "),
          suggested: { calories: snapshot.dailyCalorieTarget, protein: snapshot.proteinG, carbs: snapshot.carbsG,
            fat: snapshot.fatG, fibre: snapshot.fiberG, waterMl: input.sexAtBirth === "male" ? 3000 : 2200 } } });
        return;
      }
      res.json({ data: calculateNutrition(await getProfile(userId)) });
    } catch (error) { next(error); }
  });
  route.patch("/me", isAuth, async (req, res, next) => {
    try {
      const userId = req.auth?.userId;
      if (!userId) { res.status(401).json({ message: "Unauthorized" }); return; }
      const input = z.object({ onboardingPreferences: onboardingPreferencesSchema.optional(), dailyStepGoal: z.number().int().min(1).max(100000).optional(), trainingPreferences: trainingPreferencesSchema.optional(), name: z.string().trim().min(1).max(100), avatarId: z.enum(AVATAR_IDS), age: z.number().int().min(1).max(120).nullable().optional(), nutritionGoal: z.enum(["LOSE", "MAINTAIN", "GAIN"]).nullable().optional(), nutritionSex: z.enum(["MALE", "FEMALE"]).nullable().optional(), activityLevel: z.enum(["INACTIVE", "LOW_ACTIVE", "ACTIVE", "VERY_ACTIVE", "EXTREMELY_ACTIVE"]).nullable().optional(), goalDurationDays: z.number().int().min(7).max(728).optional(), targetWeightKg: z.number().min(20).max(400).nullable().optional(), heightCm: z.number().min(50).max(260).nullable().optional(), weightKg: z.number().min(20).max(400).nullable().optional() }).parse(req.body);
      res.json({ data: await updateProfile(userId, input) });
    } catch (error) { next(error); }
  });

  route.post("/register", validate(registerSchema), async (req, res, next) => {
    try {
      const result = await registerUser(req.body);
      setSessionCookie(res, result.token);
      res.status(201).json({ data: { user: result.user } });
    } catch (error) {
      handleAuthError(error, res, next);
    }
  });

  route.post(
    "/login",
    validate(loginSchema),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const result = await loginUser(req.body);
        setSessionCookie(res, result.token);
        res.status(200).json({ data: { user: result.user } });
      } catch (error) {
        handleAuthError(error, res, next);
      }
    },
  );

  route.post(
    "/logout",
    isAuth,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        if (!req.auth) {
          res.status(401).json({ message: "Unauthorized" });
          return;
        }

        await logoutToken(req.auth.jti, req.auth.exp);
        clearSessionCookie(res);
        res.status(200).json({ message: "Logged out" });
      } catch (error) {
        next(error);
      }
    },
  );
};
