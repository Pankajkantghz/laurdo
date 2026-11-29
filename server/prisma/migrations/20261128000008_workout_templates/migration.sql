CREATE TABLE "workout_templates" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "user_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 "title" TEXT NOT NULL,
 "exercises" JSONB NOT NULL,
 "comments" TEXT NOT NULL DEFAULT '',
 "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "workout_templates_user_id_idx" ON "workout_templates"("user_id");
