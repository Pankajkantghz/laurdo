-- Keep the legacy combined category to preserve existing rows. Catalog sync
-- reclassifies recognized names after this migration commits.
ALTER TYPE "MuscleCategory" ADD VALUE IF NOT EXISTS 'BICEPS';
ALTER TYPE "MuscleCategory" ADD VALUE IF NOT EXISTS 'TRICEPS';
ALTER TYPE "MuscleCategory" ADD VALUE IF NOT EXISTS 'GLUTES';
