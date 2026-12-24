# Feature structure

The client and server group feature-specific code under `src/features`. The app shell and API router register the pages and routes. Shared UI, middleware, configuration, and utilities stay outside feature folders.

| Feature | Client | Server |
| --- | --- | --- |
| Accounts and onboarding | `client/src/features/auth` | `server/src/features/auth` |
| Exercises and movement guides | `client/src/features/exercises` | `server/src/features/exercises` |
| Workouts | `client/src/features/workouts` | `server/src/features/workouts` |
| Programs and routines | `client/src/features/workouts/programs` and `routines` | Workout routes and services |
| Nutrition | `client/src/features/nutrition` | `server/src/features/nutrition` |
| Insights | `client/src/features/insights` | `server/src/features/insights` |
| Runs and steps | `client/src/features/runs` | `server/src/features/runs` |
| Habits | `client/src/features/habits` | `server/src/features/habits` |
| Administration | `client/src/features/admin` | `server/src/features/admin` |
| Activity sharing | `client/src/features/sharing` | Client-side image rendering |
| Home and activity feed | `client/src/features/dashboard` and `activity` | Existing workout and report endpoints |

Exercise catalog data and training preference schemas remain in `server/src/constants` because seed scripts and multiple features consume them. The shared report route exposes nutrition and step endpoints alongside Insights.

When adding a feature, keep its page, domain-specific components, routes, and services together. Add shared code to `components/common`, `lib`, or server utilities only when multiple features need it. Keep tests close to the existing test suites and describe behavior changes in the commit message.
