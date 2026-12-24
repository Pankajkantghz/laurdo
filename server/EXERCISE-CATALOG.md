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

## Movement guides

The authenticated exercise list adds a guide and aliases to recognized shared records. Guides live in `src/constants/exercise-guides.ts`, keyed by canonical name. The existing database IDs and saved workouts remain unchanged. No migration or external exercise service is needed. User-created records keep their own descriptions.

When adding a shared exercise, include its guide, both Laurdo preview files in `client/public/exercises`, and mappings for the name and aliases in `client/src/lib/exercise-gifs.json`. Run `pnpm exec vitest run tests/exercise-guides.test.ts` in server and `node tests/exercise-media.test.mjs` in client.

### Animation review

Both poses of all 184 shared exercises were visually checked against the intended movement and equipment. The low-to-high fly, two-handed landmine press, cable lateral raise, incline curl, Baithak, L-sit, V-ups and plate pinch received revised original artwork. Two frames cannot show every transition, grip orientation, tempo or breathing pattern. Selected guides call out omitted stages. Holds show positions to maintain. The illustrations and difficulty ratings have not been verified by a coach.

Reference libraries for further technique review include [ACE](https://www.acefitness.org/resources/everyone/exercise-library/) and [Catalyst Athletics](https://www.catalystathletics.com/exercises/).

### Workout roadmap

- Keep Laurdo GIFs accessible during active workouts. Count elapsed time up from Start, exclude paused intervals, resume on request and record duration on Finish.
- After login, ask about age, weight, height and preferred training style. Offer program recommendations for home training, calisthenics, gym and CrossFit.
- Simplify the workout page with shorter labels and recognizable icons with accessible names.
- Open an activity chooser from the plus button with workout, run, walk, swim and other supported activities.

## Gym chest batch

Run `pnpm exec tsx src/scripts/seed-chest.ts` from the server directory against the isolated local database. The command is limited to the local Compose address and rejects production mode. It checks IDs and links and runs twice. The existing full startup sync still includes chest. A matching shared alias is renamed in place. Conflicting shared IDs stop the transaction for manual review. A custom name is never merged with a shared record.

The initial inspection found 184 shared movements including 22 chest exercises. The batch adds 24 chest entries. The 46 guides use one or more workout environments, with equipment requirements shown separately. Upper and lower are training emphases, not separate muscles. Flat presses cover general chest training. Diamond push-ups also list triceps as a primary muscle. Only the standard flat barbell bench press receives the bench-press record focus. The assisted dip load means counterweight.

The catalog distinguishes exercise mechanics from brands and weight-stack designs. Machine press entries cover selectorized and plate-loaded versions at the same angle. No separate records were added solely for grip hardware. The existing landmine press stays under shoulders.

The exercise descriptions and illustrations are Laurdo originals generated with AI assistance. No external dataset, third-party images or sublicensed animations were imported. Human review is pending. Two-pose demonstrations illustrate endpoints only. Animated WebP files are served from the client with GIF fallback and static PNG for reduced motion. The chest guides and media paths are maintained in code, without additional database columns.

## Gym shoulder batch

Use `pnpm exec tsx src/scripts/seed-shoulder.ts` from the server directory with the isolated local Compose database. The shared local runner rejects production mode and checks original exercise IDs and workout links after a repeat seed.

This batch adds 24 movements to 21 existing shoulder exercises. It includes forward raises, external and internal rotation, overhead stability and scapular control. Machine presses at the same angle share a record regardless of how the machine is loaded. Strict presses and push presses remain separate. Equipment and environment tags describe where each movement can be performed. Carry distance is a catalog tracking preference only.

All 45 local WebP previews have GIF and reduced-motion PNG alternatives. The guide text and previews are original AI-assisted Laurdo content with human review pending. No external exercise images or dataset records were imported. The two poses illustrate endpoints and may omit small transitions, particularly for rotation and shoulder blade exercises.

## Gym back batch

Run `pnpm exec tsx src/scripts/seed-back.ts` from the server directory against the local Compose database. The local seed validates the back group, repeats the write and checks existing IDs and links. Run the integration test with `LOCAL_CATALOG_TEST_DATABASE_URL` pointing to the isolated local catalog.

The 30 previous entries and 24 additions cover rows, vertical pulling, pullovers, shrugs, hangs and loaded hinges. Existing deadlift and clean pull record mappings are unchanged. A rack pull has a shorter range and does not count toward a full deadlift record. Inverted rows share the Australian pull-up ID. The ring variation uses separate equipment. Assisted pull-up weight denotes counterweight. Dead hangs use duration as a catalog preference.

The 54 previews are original AI-assisted Laurdo illustrations in WebP, with GIF and still PNG alternatives. The two positions illustrate endpoints only. Grip changes and small scapular movements can be hard to distinguish. All previews await human review. No third-party artwork or dataset records were imported.

## Gym legs batch

Run `pnpm exec tsx src/scripts/seed-legs.ts` from the server directory against the local Compose database. The LEGS scope covers the LEG and GLUTES categories in one transaction. Both retain distinct muscle classifications. The repeat pass checks for unintended writes, lost IDs and workout links. Use `LOCAL_CATALOG_TEST_DATABASE_URL` for the isolated integration test.

The 27 leg and three glute entries were extended with 24 leg and eight glute movements. Existing back-category deadlifts retain their IDs. Dumbbell and single-leg Romanian deadlifts stay separate from the barbell record. Wall sits use duration as a tracking preference only. The guide layer carries the added fields without changing database columns.

The 62 animated WebP previews include original GIF and still PNG alternatives. The wall-supported tibialis raise replaces an earlier machine illustration. All guides and illustrations are AI-assisted Laurdo originals pending human review. Two positions can omit transitions and equipment setup. No third-party artwork or dataset records were imported.

## Gym biceps batch

Run `pnpm exec tsx src/scripts/seed-biceps.ts` from the server directory against the isolated local Compose database. Use `LOCAL_CATALOG_TEST_DATABASE_URL` for the opt-in integration test. The seed uses the BICEPS scope and checks the repeat pass, original IDs and workout links.

The original eight exercises and 20 additions include different grips, bench angles, cables, bands, machine and ring curls. Bicep and biceps spellings resolve to existing canonical names. Preacher Curl remains the EZ-bar variation. The straight bar, cable, machine and unilateral dumbbell versions have distinct records. Chin-ups and reverse barbell curls remain under Back and Forearms respectively.

All 28 previews have a compressed animated WebP, a GIF fallback and a reduced-motion PNG. The two poses illustrate endpoints. Follow the written guidance for grip and alternating repetitions. Content is original AI-assisted Laurdo material with human review pending. No external dataset records or third-party artwork were imported.

## Gym triceps batch

Run `pnpm exec tsx src/scripts/seed-triceps.ts` from the server directory against the isolated local Compose database. Use `LOCAL_CATALOG_TEST_DATABASE_URL` for the opt-in integration test. The seed is limited to TRICEPS and checks the repeat pass, original IDs and workout links.

The ten original entries and 20 additions cover lying and overhead extensions, kickbacks, pushdowns, presses and dips. Close-grip presses do not count toward standard bench press records. Upright parallel bar dips have a separate guide from forward-leaning chest dips. Weighted dips and diamond push-ups retain their existing chest IDs. Cable glute kickbacks and cable triceps kickbacks require distinct names.

All 30 previews have local animated WebP files, GIF fallbacks and static PNGs. The AI-assisted Laurdo illustrations show two positions and await human technique review. Check the written instructions for grip and attachment details. No third-party artwork or dataset records were imported.

### Gym forearms and grip

The local batch retained six exercises and added twelve for a total of 18.
Run `pnpm run build && node dist/scripts/seed-forearms.js` from server against the isolated local catalog.
Guides and metadata live in the application. Original Laurdo AI-assisted illustrations
are served as two-frame WebP loops with GIF and still PNG fallbacks. All await human review.

### Gym core and abs

The local batch retained 17 exercises and added 16 for a total of 33.
Run `pnpm run build && node dist/scripts/seed-abs.js` from server against the isolated local catalog.
The application supplies guides and movement metadata. Original AI-assisted Laurdo
illustrations use animated WebP loops with GIF and PNG fallbacks. All await human review.
The Turkish get-up preview shows only the start and finish.

## Phase 2 staging and review

The [Free Exercise DB](https://github.com/yuhonas/free-exercise-db) snapshot and
its upstream Unlicense are in `staging/free-exercise-db`. The importer checks
the pinned SHA-256 before connecting. No upstream image files are used.
Run from `server` with the isolated local catalog in `.env`.

```sh
pnpm run build
node staging/catalog.test.mjs
node --env-file=.env staging/import.mjs
```

The import writes only to `exercise_staging.free_db` and local review CSV files.
The API and its normal seed do not load staging. Mappings use shared IDs only.
Original source records remain traceable. Only pending rows are candidates.
Check each candidate against existing movements and other pending rows,
including equipment, angle, grip and stance. Add equivalents to
`staging/free-exercise-db/mappings.json` and rerun the import. A conflicting
existing mapping stops the transaction. Resolve ambiguous or incomplete data
before considering it for release. Never delete or rename existing workout rows.

The 897 source records include 541 pending entries in `candidates.csv`.
The 132 movements in `full-body-review.csv` reuse decisions across muscle
groups and count once in the total. The eight neck records appear in
`neck-review.csv`. Staging decisions still require human content and media
review before publication.

### Publish a reviewed entry

1. Review the instructions, category, muscles, equipment, environments and
   demonstration. Check both phases of the movement and equipment operation.
   Record the actual reviewer and date. A passing asset test alone cannot verify form.
2. Supply original Laurdo GIF, PNG and animated WebP files and register the
   lowercase canonical name in `client/src/lib/exercise-gifs.json`.
3. Prepare a JSON object matching `ReviewedExercise` in
   `src/constants/reviewed-exercises.ts`. Use the CSV source ID. Only set both
   approvals after human review. Use the appropriate movement focus for record lifts.
4. Run `pnpm run build`, then `node --env-file=.env staging/promote.mjs review.json`.
   This changes the source release list. A running development watcher may sync
   immediately. Keep it disconnected from production. Rebuild and run the staging,
   catalog, guide and client media tests before deploying both apps.
5. Normal server startup inserts approved entries. It refuses to overwrite an
   incompatible existing record. Repeat the local import after sync to link
   the source ID to the new shared ID. Production deployments require separate approval.
