-- Accelerate the case-insensitive substring filters used by GET /exercises.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX "exercises_name_trgm_idx" ON "exercises" USING GIN ("name" gin_trgm_ops);
CREATE INDEX "exercises_description_trgm_idx" ON "exercises" USING GIN ("description" gin_trgm_ops);
