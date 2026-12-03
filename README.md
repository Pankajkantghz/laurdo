# Laurdo

Laurdo is a fitness tracking app for planning workouts and keeping training, activity, and nutrition in one place. Use it to record sessions, see progress over time, and keep personal goals organized.

## What you can do

- **Plan workouts:** create sessions, choose exercises, and track sets, reps, weights, notes, and completion.
- **Track activities:** log gym sessions, runs, and other activities; review and share activity summaries.
- **Build routines:** save reusable workouts and manage training programs.
- **Monitor progress:** view activity history, personal records, training reports, goals, and weight progress.
- **Track daily habits:** log steps and review habit history.
- **Record nutrition:** set nutrition goals and keep date-based daily food totals.
- **Manage your profile:** update your profile and review recent training at a glance.

## Tech stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, and React Router
- **Backend:** Node.js, Express, and TypeScript
- **Database:** PostgreSQL with Prisma ORM

## Project structure

- `client/` — responsive web app and user interface
- `server/` — API, authentication, database schema, migrations, and seed data

## Run locally

You need Node.js, pnpm, and a running PostgreSQL database.

1. Copy `server/.env.example` to `server/.env`. Set `DATABASE_URL` to your PostgreSQL connection string and set a long, random `JWT_SECRET`.
2. Install server dependencies, create the database schema, and seed the exercise catalog:

   ```sh
   cd server
   pnpm install
   pnpm db:migrate
   pnpm db:seed
   pnpm dev
   ```

3. In a second terminal, install and start the frontend:

   ```sh
   cd client
   pnpm install
   pnpm dev
   ```

Open `http://localhost:5173`. The Vite development server proxies `/api` requests to the backend at `http://localhost:3000`.

## Main pages

- `/` — home dashboard
- `/workouts` — workouts, routines, and training programs
- `/activities` — activity history and logging
- `/insights` — progress, reports, and personal records
- `/nutrition` — daily nutrition tracking
- `/profile` — profile and training overview

## Useful commands

Run these from the relevant folder:

- Client: `pnpm dev`, `pnpm build`, `pnpm preview`
- Server: `pnpm dev`, `pnpm build`, `pnpm test`, `pnpm db:migrate`, `pnpm db:seed`
