import { config } from "../../config/index";
import type { AvatarId } from "../../constants/avatars";
import { prisma } from "../../loaders/prisma.js";
import bcrypt from "bcryptjs";
import argon2 from "argon2";
import jwt, { JwtPayload, SignOptions } from "jsonwebtoken";
import { randomUUID } from "node:crypto";

export class AuthError extends Error {
  constructor(
    public statusCode: number,
    message: string,
  ) {
    super(message);
  }
}

const signToken = (userId: string): string => {
  const jti = randomUUID();
  return jwt.sign({ sub: userId, jti }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn as SignOptions["expiresIn"],
  });
};
export const registerUser = async (input: {
  email: string;
  password: string;
  name: string;
  avatarId?: AvatarId;
}) => {
  const email = input.email.trim().toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new AuthError(409, "Email already registered");
  }

  const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });
  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      name: input.name,
      avatarId: input.avatarId,
    },
    select: {
      id: true,
      email: true,
      name: true,
      avatarId: true,
      heightCm: true,
      weightKg: true,
      targetWeightKg: true,
      goalStartWeightKg: true,
      weightGoalDate: true, goalDurationDays: true, goalStartedAt: true,
      age: true,
      nutritionGoal: true, nutritionSex: true,
      activityLevel: true,
      createdAt: true,
      trainingPreferences: true, onboardingPreferences: true, dailyStepGoal: true,
      preferredLanguage: true,
    },
  });

  const token = signToken(user.id);
  return { user, token };
};

export const loginUser = async (input: { email: string; password: string }) => {
  const email = input.email.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email } });

  const legacy = user?.passwordHash.startsWith("$2") ?? false;
  const valid = user ? (legacy ? await bcrypt.compare(input.password, user.passwordHash) : await argon2.verify(user.passwordHash, input.password)) : false;
  if (!user || !valid) {
    throw new AuthError(401, "Invalid email or password");
  }

  // bcrypt ignores bytes after 72; don't silently migrate an ambiguous password.
  if (legacy && Buffer.byteLength(input.password, "utf8") <= 72) {
    const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });
    await prisma.user.updateMany({ where: { id: user.id, passwordHash: user.passwordHash }, data: { passwordHash } });
  }

  const token = signToken(user.id);
  return {
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      avatarId: user.avatarId,
      heightCm: user.heightCm,
      weightKg: user.weightKg,
      targetWeightKg: user.targetWeightKg,
      goalStartWeightKg: user.goalStartWeightKg,
      weightGoalDate: user.weightGoalDate, goalDurationDays: user.goalDurationDays, goalStartedAt: user.goalStartedAt,
      age: user.age,
      nutritionGoal: user.nutritionGoal, nutritionSex: user.nutritionSex,
      activityLevel: user.activityLevel,
      createdAt: user.createdAt,
      trainingPreferences: user.trainingPreferences, onboardingPreferences: user.onboardingPreferences, dailyStepGoal: user.dailyStepGoal,
      preferredLanguage: user.preferredLanguage,
    },
    token,
  };
};

export const authenticateToken = async (token: string) => {
  let decoded: JwtPayload;
  try {
    decoded = jwt.verify(token, config.jwtSecret, { algorithms: ["HS256"] }) as JwtPayload;
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      throw new AuthError(401, "Invalid or expired token");
    }
    throw error;
  }

  if (
    typeof decoded.sub !== "string" ||
    typeof decoded.jti !== "string" ||
    typeof decoded.exp !== "number"
  ) {
    throw new AuthError(401, "Invalid token");
  }

  const revoked = await prisma.tokenDenylist.findUnique({
    where: { jti: decoded.jti },
  });

  if (revoked && revoked.expiresAt > new Date()) {
    throw new AuthError(401, "Token has been revoked");
  }

  const user = await prisma.user.findUnique({
    where: { id: decoded.sub },
    select: {
      id: true,
      email: true,
      name: true,
      createdAt: true,
      trainingPreferences: true, onboardingPreferences: true, dailyStepGoal: true,
    },
  });

  if (!user) {
    throw new AuthError(401, "Unauthorized");
  }

  return {
    user,
    auth: {
      userId: user.id,
      jti: decoded.jti,
      exp: decoded.exp,
    },
  };
};

export const logoutToken = async (jti: string, exp: number): Promise<void> => {
  const expiresAt = new Date(exp * 1000);
  if (expiresAt > new Date()) {
    await prisma.tokenDenylist.upsert({
      where: { jti },
      update: { expiresAt },
      create: { jti, expiresAt },
    });
  }
};
