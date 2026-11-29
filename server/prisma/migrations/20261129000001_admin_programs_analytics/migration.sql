CREATE TABLE "published_programs" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "content" JSONB NOT NULL,
 "published" BOOLEAN NOT NULL DEFAULT false,
 "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updated_at" TIMESTAMP(3) NOT NULL
);
CREATE TABLE "app_visits" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "user_id" TEXT REFERENCES "users"("id") ON DELETE SET NULL,
 "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "app_visits_created_at_idx" ON "app_visits"("created_at");
CREATE TABLE "user_activity_days" (
 "user_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
 "date" DATE NOT NULL,
 PRIMARY KEY ("user_id", "date")
);
CREATE INDEX "user_activity_days_date_idx" ON "user_activity_days"("date");
