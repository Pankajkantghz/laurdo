# Exercise catalog and progress reports

The API now synchronizes the shared exercise catalog before accepting requests. This also runs in the standard production Docker image; the old image did not execute the separate seed file.

The synchronization is repeatable, uses a database transaction and advisory lock, and preserves exercise IDs and workout history. It updates shared catalog metadata and fills missing/Other classifications on existing custom exercises only when their normalized names match a catalog entry. Unknown exercises remain Other; there is no guessed muscle classification.

Progress reports can also resolve known exercise names from the workout's saved name when its exercise reference is missing or unclassified. Sets without a known match appear under Other / unclassified. Shoulders, arms, core, forearms, cardio, and flexibility now appear when trained; reports previously included only legs, chest, and back. Personal records require a recognized movement focus.

Custom exercise creation accepts a muscle group. The workout exercise picker offers this choice when adding a new exercise. If omitted, the API uses an exact normalized catalog match, otherwise Other.

## Deploy with Compose

First apply the new muscle-category migration to the target database, using its DATABASE_URL, before restarting the API. From `server`:

```sh
pnpm exec prisma migrate deploy
```

The separate `Dockerfile.seed` image now runs migrations before seeding and can be used as a Northflank initialization job with the database connection configured.

Then, from the repository root, with the deployment's environment file:

```sh
docker compose --env-file .env.compose up -d --build backendapi
```

The API will sync the catalog on startup. Check the log for `Exercise catalog ready`:

```sh
docker compose --env-file .env.compose logs backendapi
```

For a deployment that only pulls images, publish the rebuilt server image and recreate `backendapi`. An old running image does not receive source changes automatically.

A manual repeat is available in the rebuilt production image:

```sh
docker compose --env-file .env.compose exec backendapi node dist/scripts/seed-exercises.js
```

Outside Docker, the existing `pnpm db:seed` command still works from `server`. The separate `Dockerfile.seed` includes the shared source catalog as well.

The `20261202000001_nine_muscle_groups` migration adds Biceps, Triceps, and Glutes while retaining the legacy combined enum for existing data. Startup sync splits recognized old arm exercises and moves known glute exercises into Glutes. The nine main groups are Chest, Back, Shoulders, Biceps, Triceps, Forearms, Abs, Legs, and Glutes; additional non-muscle categories are only shown when they contain sets. No workouts are deleted or fabricated. A week with no completed workouts still correctly reports zero sets.
