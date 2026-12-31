ALTER TABLE "users" ADD COLUMN "onboarding_preferences" JSONB;
-- Existing accounts have already entered the app.
UPDATE "users" SET "onboarding_preferences" = '{"completed":true}'::jsonb WHERE "onboarding_preferences" IS NULL;
