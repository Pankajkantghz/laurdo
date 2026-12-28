ALTER TABLE "runs" ADD COLUMN "route_points" JSONB,
  ADD COLUMN "elapsed_seconds" INTEGER,
  ADD COLUMN "elevation_m" DOUBLE PRECISION,
  ADD COLUMN "tracking_id" TEXT;
CREATE UNIQUE INDEX "runs_user_id_tracking_id_key" ON "runs"("user_id", "tracking_id");
