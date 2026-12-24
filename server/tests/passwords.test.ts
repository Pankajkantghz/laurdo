import { beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";
import argon2 from "argon2";

const db = vi.hoisted(() => ({ user: { findUnique: vi.fn(), create: vi.fn(), updateMany: vi.fn() } }));
vi.mock("../src/loaders/prisma.js", () => ({ prisma: db }));
process.env.DATABASE_URL = "postgresql://test:test@localhost:5432/test";
process.env.JWT_SECRET = "test-only-secret-not-used-for-real-accounts";
const { loginUser, registerUser } = await import("../src/features/auth/auth.service");

beforeEach(() => vi.clearAllMocks());
describe("password hashing", () => {
  it("stores new passwords with Argon2id", async () => {
    db.user.findUnique.mockResolvedValue(null);
    db.user.create.mockImplementation(async ({ data }: { data: { passwordHash: string } }) => ({ id: "user", ...data }));
    await registerUser({ email: "user@example.com", name: "User", password: "Example1!" });
    const hash = db.user.create.mock.calls[0][0].data.passwordHash;
    expect(hash).toMatch(/^\$argon2id\$/);
    expect(await argon2.verify(hash, "Example1!")).toBe(true);
  });
  it("upgrades a valid legacy bcrypt password without overwriting a concurrent change", async () => {
    const oldHash = await bcrypt.hash("Example1!", 4);
    db.user.findUnique.mockResolvedValue({ id: "user", email: "user@example.com", passwordHash: oldHash });
    db.user.updateMany.mockResolvedValue({ count: 1 });
    await loginUser({ email: "user@example.com", password: "Example1!" });
    const update = db.user.updateMany.mock.calls[0][0];
    expect(update.where.passwordHash).toBe(oldHash);
    expect(await argon2.verify(update.data.passwordHash, "Example1!")).toBe(true);
  });
  it("rejects an incorrect legacy password", async () => {
    db.user.findUnique.mockResolvedValue({ passwordHash: await bcrypt.hash("Example1!", 4) });
    await expect(loginUser({ email: "user@example.com", password: "wrong" })).rejects.toMatchObject({ statusCode: 401 });
    expect(db.user.updateMany).not.toHaveBeenCalled();
  });
});
