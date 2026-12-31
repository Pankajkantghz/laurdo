# Laurdo

Laurdo is a fitness journal for planning training and keeping workouts, activities, progress, steps, and nutrition together. Create a session for the future or record one you have completed, then use Insights to review your history over time.

## Getting started

1. Create an account and sign in.
2. Open **Training** to plan a workout, browse programs, or record an activity. You can also use the **Log** action from the home page or mobile navigation.
3. Add exercises or activity details, choose the date and status, and save the session.
4. Mark scheduled sessions completed when you finish them. Completed sessions feed your activity history and relevant reports.
5. Visit **Insights**, **Nutrition**, and your **Profile** to review your progress.

## Home

The home dashboard brings together recent activity, quick actions, training information, daily steps, and nutrition. The activity feed shows completed sessions; open a session for details or use the available edit, delete, and share actions. When the feed is empty, choose **Log an activity** to create your first entry.

The dashboard also provides shortcuts to training, scheduled sessions, and relevant reports. The mobile layout includes a bottom navigation bar for Home, Workouts, Log, Insights, and Nutrition.

## Training and workouts

Open **Training** to see your sessions and select an activity type. The page includes **Completed**, **Scheduled**, **Saved routines**, and **Programs** views. Search sessions by name and use the sort control to change their order.

### Create and log a workout

Choose the workout activity type and select **Log workout**. Give the session a name and date, add exercises from the catalog, and enter the details that apply, such as sets, reps, weight, bodyweight, rest, and notes. Save the session as completed when it is finished, or schedule it for later. You can open a session to review its exercises and notes, and edit or delete it when needed.

Exercise records in completed workouts are used in the strength reports. For weight charts, record the weight lifted; for repetition charts, record sets and reps. A bodyweight exercise can be marked as such. For a weighted pull-up, enter the added weight and leave Bodyweight unchecked if you want to track that added weight.

### Optional Elasticsearch for exercise search

The exercise picker searches immediately using its local catalog. The server can supplement results using Elasticsearch with fuzzy matches on exercise names, aliases, muscles, and equipment. PostgreSQL stores the catalog and checks access to every returned exercise. Only shared exercises are indexed in Elasticsearch.

For local development, start the loopback-only test service with `docker compose -f compose.local.yaml up -d elasticsearch`, set `ELASTICSEARCH_URL=http://127.0.0.1:9200` in `server/.env`, and start the API. The API indexes the shared catalog on startup and adds new shared exercises when an administrator creates them.

For a hosted cluster, set `ELASTICSEARCH_URL` to the HTTPS endpoint and `ELASTICSEARCH_API_KEY` to the encoded API key in the API environment. Grant the key permission to create, write, search, and refresh the exercise index. Set `ELASTICSEARCH_EXERCISE_INDEX` to a distinct name per environment if deployments share a cluster. The default is `laurdo-exercises-v1`.

### Schedule a session

Select **Scheduled**, choose **Schedule**, and enter the date and session details. Scheduled sessions help you plan ahead; they appear in completed activity reports after you mark them completed. You can review and edit a scheduled session before completing it.

### Save and reuse routines

A routine is a reusable session. Save a workout as a routine, give it a name, and find it under **Saved routines**. Its exercises, sets, reps, weights, rest, and notes are copied into the routine; the original workout and its progress remain unchanged. Use **Schedule** on a saved routine to create another session from it. You can also create and manage your own routines from the saved routines area.

### Browse training programs

The **Programs** view offers prepared training plans. Filter the available plans by activity, goal or focus, days per week, and level. Open a program to review its weekly schedule, sessions, exercises, guidance, and any listed sources. Program sessions can be used to plan your training, and program information can be saved to your personal programs for reuse and adjustment.

Examples include Full Body Foundations, Upper / Lower Muscle Builder, Full Body Strength, Squat, Bench & Deadlift, Push / Pull / Legs, and athletic or conditioning programs. Running options include aerobic foundation, 5K, 10K, half marathon, marathon, middle-distance, and sprint plans. Availability depends on the selected activity and filters.

## Activities and history

Laurdo supports strength training and other activity types, including running, cycling, and walking. When logging an activity, select its type and enter the relevant details, such as a session name, date and time, duration, distance, status, and optional notes. Fields vary with the activity.

The **Activities** page collects completed activity history. Filter by activity type, search, sort, and open entries for details. Depending on the entry, you can edit, delete, or share a summary. Sharing offers a text summary that can be copied or saved. A completed run can show distance, duration, and average pace when the necessary data is available.

## Insights

Choose a report date and activity filter to explore your training. The reports use recorded data, so an empty chart means there are no matching completed records in the selected period. Use the range controls on charts to change the time window where available.

### Workout and exercise insights

The workout report includes completed workout totals, weekly sets, workouts this month, training days, weekly streak, and the most recent workout. It also shows weekly sets by muscle group and other training totals.

The **Personal records** card lets you select a main lift to see its recorded progress. Choose **Add exercise** to track a particular library or custom exercise separately. Search the exercise list, optionally narrow it to exercises you have logged, and select the exercise you want to follow. For a selected individual exercise:

- **Weight** shows the heaviest weight recorded on each day, with a personal best and session count. The daily value can rise or fall.
- **Daily reps** shows total reps for the day, calculated from the recorded sets and reps.
- Totals include sets, reps, and training volume for the selected exercise.
- Use the exercise's options menu to remove it from Insights. This removes the shortcut, not the workout history.

### Running, steps, and other activities

Activity reports summarize completed sessions and may show training time, distance, active days, recent activity, and weekly streaks. Running reports include distance and pace charts where the relevant data has been recorded. Other activity reports show active minutes, sessions, distance where applicable, and activity breakdowns.

Use the **Steps** section to enter steps for today or an earlier date, set a daily goal, and review step history and progress. Steps are entered through the app rather than assumed from a device connection.

## Nutrition

The **Nutrition** page is a date-based daily log. Select a meal to search foods, choose a weight or an available serving, review nutrients, and add it to the day. The catalog contains USDA FoodData Central SR Legacy (2018), Foundation Foods (October 2026), and FNDDS 2021–2023 data with Indian names for selected staples. Values are per 100 g and scaled to the chosen weight. The catalog is included with the server, so no external API key or separate seed command is needed. FoodData Central is public domain (CC0 1.0); see https://fdc.nal.usda.gov/download-datasets/. Branded products are imported into PostgreSQL, with brand names and barcodes searchable. The included USDA catalog works without an external API key.

The daily summary shows calories, protein, carbohydrates, fat and fibre. Expand Micronutrients below the meals to see available sugar, minerals, cholesterol and vitamins from logged foods. “No data” means a value was not supplied, and “partial” means one or more entries or manually entered daily totals do not have that nutrient. When a food lacks calories or a macronutrient, the known totals are marked partial in Nutrition and history. Manual meals, daily totals and water can still be entered separately. Run the Prisma migrations when upgrading an existing local database.

Set or edit daily targets to compare your intake against your goals. The page displays calorie and nutrient progress, including how much is left or above a target. It also offers suggested targets based on the available profile information and an option to use automatic targets. Target settings are saved in the browser.

The server ships a small catalog of manufacturer-sourced branded foods, including Amul, Nakpro and Chobani. Search by brand and product, then choose a serving on the food details page before logging. Each bundled product links to its published source.

To expand the branded catalog, download the branded JSON ZIP from [USDA FoodData Central](https://fdc.nal.usda.gov/download-datasets/), apply the Prisma migrations, then run `python3 server/scripts/import-usda-branded.py /path/to/FoodData_Central_branded_food_json_YYYY-MM-DD.zip`. The importer uses `DATABASE_URL` or `server/.env`, requires the PostgreSQL `psql` client, and refreshes only USDA branded records in a single transaction. Each deployed database needs its own import. Food search runs locally and uses PostgreSQL trigram matching for imported products when no direct results are found.

### Food search API

The food API uses the same authenticated session as the rest of Laurdo. Search by food, brand or barcode with `GET /api/foods?q=banana&offset=0&limit=30`. The response includes foods, their source, nutrient values per 100 g, units, total matches, offset and limit. The limit accepts 1–100 and the offset starts at 0.

Use `GET /api/foods/173944` for a food and its source values, and `GET /api/foods/173944/servings` for USDA portions and supported standard units. For example, `GET /api/foods/173944/nutrition?servingId=usda-93514&quantity=1.5` calculates 1.5 USDA small bananas. `POST /api/foods/173944/calculate-nutrition` accepts `{"servingId":"usda-93514","quantity":1.5}` and returns the same calculation. `GET /api/foods/173944?grams=50` remains available for foods whose source data is per 100 g.

The result contains macro and micronutrients, units, grouped sections, the source, and the calculated edible weight or volume. Quantities are limited to 5000 g or ml per entry. `null` means the data is unavailable. Household volume conversions use USDA portion weights and US customary volume equivalents when the source provides an unambiguous food-specific relationship. Values are estimates and source portions can reflect a particular preparation. No general density or serving size is assumed.

Use `POST /api/meals/add-food` with `foodId`, `category`, optional `date`, `servingId`, `quantity` and a UUID `requestId`. Repeating the same request ID returns the same entry. `GET /api/meals/daily-summary?date=2026-12-28` returns the day's entries and nutrient totals. Use `GET` and `PUT /api/users/preferences/measurement` to read and save the region, preferred weight unit and preferred volume unit. These endpoints require a signed-in session and mutations require a CSRF token. `/api/reports/nutrition/foods` remains available to existing clients.

### Nutrition suggestions

Open **Suggested daily targets** to see estimates based on your saved profile. To calculate them, complete your height, weight, age (19 or older), sex used for the calculation, and typical activity level. You can enter targets manually if you do not provide these details.

The estimate uses the adult Mifflin–St Jeor equation to calculate basal metabolic rate (BMR), then applies an activity factor to estimate maintenance energy needs (TDEE). A weight goal can adjust the starting calorie target: approximately 300 kcal below maintenance for loss, no adjustment for maintenance, or 250 kcal above maintenance for gain. Suggested targets also include protein, carbohydrates, fat, fibre, and water. The starting macro split is 20% protein, 50% carbohydrates, and 30% fat; fibre starts at 14 g per 1,000 kcal. The water target is a beverage baseline and may need adjustment for exercise or heat.

Choose **Review suggestions** to open the target editor, or **Recalculate & fill suggestions** to fill it with updated estimates. Review and edit the values before saving. Saving creates custom targets on the current browser; choose **Use automatic targets** to follow profile-based suggestions again. Suggestions are starting estimates for adults, not a prescription, and exclude pregnancy and breastfeeding. A weight-goal timeline does not guarantee a result.

The **Calories by date** graph displays daily calorie totals over the selected range; longer ranges can show monthly daily averages. Select a bar to inspect the day's calorie and nutrient details. Choose the date and range controls to review earlier entries.

## Profile and goals

The profile brings together account details, recent activity, training progress, and nutrition views. Use the activity filters to explore recent sessions and the progress view to review training over time.

A weight goal lets you record a target and review your starting weight, current weight, change, timeline, and progress toward the target. The displayed planned pace is a target rather than a prediction. Profile information can also be used to calculate suggested nutrition targets.

## Account and administration

Create an account with your name, email, and password, and sign in to access your journal. Administrators configured through the server environment can access the administrative interface, including exercise management.

## Technology and project structure

- **Client:** React, TypeScript, Vite, Tailwind CSS, and React Router in `client/`.
- **Server:** Express and TypeScript in `server/`.
- **Database:** PostgreSQL with Prisma; schema, migrations, and seed data are in `server/prisma/`.

## Run locally

You need Node.js, pnpm, and a running PostgreSQL database.

1. Copy `server/.env.example` to `server/.env`. Add `DATABASE_URL` for your PostgreSQL database and set a long, random `JWT_SECRET`. Keep `.env` private and do not commit it.
2. Install server dependencies, apply development migrations, seed the exercise catalog, and start the API:

   ```sh
   cd server
   pnpm install
   pnpm db:migrate
   pnpm db:seed
   pnpm dev
   ```

3. In another terminal, start the client:

   ```sh
   cd client
   pnpm install
   pnpm dev
   ```

Open `http://localhost:5173`. Vite proxies `/api` requests to the backend on port 3000 by default.

If Prisma reports `P1001`, verify that PostgreSQL is running and that the host, port, database name, and credentials in `DATABASE_URL` match your database. The repository also includes `compose.local.yaml` for an isolated local PostgreSQL instance on `127.0.0.1:5544`; configure the server connection to match it if you choose to use it. `compose.yaml` defines a separate containerized backend and database configuration.

## Main pages

| Path | Purpose |
| --- | --- |
| `/` | Home dashboard |
| `/workouts` | Training, scheduled sessions, saved routines, and programs |
| `/activities` | Completed activity history |
| `/insights` | Training reports, exercise records, and steps |
| `/nutrition` | Daily nutrition, targets, and history |
| `/profile` | Profile, goals, and training overview |

## Useful commands

Run commands from the relevant directory:

- Client: `pnpm dev`, `pnpm build`, `pnpm preview`
- Server: `pnpm dev`, `pnpm build`, `pnpm test`, `pnpm db:migrate`, `pnpm db:seed`

## Calorie and macro planner

Open **Nutrition → Calorie & macro planner** to preview and save an adult target, switch goals, or review target history. Saved planner targets feed the existing nutrition dashboard. The older custom-target editor remains available as a browser-local override; saving a planner target clears that override on the current device.

The authenticated API provides:

| Endpoint | Purpose |
| --- | --- |
| `POST /api/targets/calculate` | Preview a validated target without saving |
| `POST /api/targets` | Save an immutable target snapshot |
| `GET /api/targets/current` | Get the latest effective snapshot |
| `GET /api/targets/history` | Get the latest 20 snapshots |
| `POST /api/targets/recalibrate` | Recalibrate from confirmed complete logs |

Calculate and save accept the same JSON input, for example

```json
{
  "weightKg": 80,
  "heightCm": 180,
  "ageYears": 30,
  "sexAtBirth": "male",
  "activityLevel": "moderate",
  "goalType": "cut",
  "goalRateKgPerWeek": -0.4,
  "unitSystem": "metric",
  "pregnantOrBreastfeeding": false,
  "clinicalReview": false
}
```

For a deadline goal, replace the weekly rate with `targetWeightKg` and a future `deadline` in YYYY-MM-DD format. Optional `bodyFatPercent` selects Katch–McArdle. Optional `manualCalories` creates a manual-override snapshot. All measurements in the API use kg and cm regardless of display units.

The planner uses estimates for adults 19 and older. Pregnancy, breastfeeding and clinical-review flags block automatic calculations. Calorie floors are screening guardrails, not a guarantee of safety. Recalibration requires explicit confirmation of 14, 21 or 28 complete days, positive daily intake and at least four weigh-ins in each endpoint week. It smooths and limits TDEE changes to 150 kcal per update, at most once every seven days. The confidence score is a heuristic for data coverage.

**Database deployment:** Apply the new Prisma migration before deploying the server. From `server`, run `pnpm exec prisma migrate deploy` against the intended database, then `pnpm exec prisma generate`. The target integration test requires an isolated local `NUTRITION_TEST_DATABASE_URL` named `laurdo_nutrition_test` with migrations applied.
