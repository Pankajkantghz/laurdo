CREATE TABLE "personal_programs" (
 "id" TEXT NOT NULL,
 "user_id" TEXT NOT NULL,
 "title" TEXT NOT NULL,
 "description" TEXT NOT NULL DEFAULT '',
 "days" JSONB NOT NULL,
 "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updated_at" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "personal_programs_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "personal_programs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "personal_programs_user_id_idx" ON "personal_programs"("user_id");
