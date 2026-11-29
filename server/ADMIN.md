# Admin panel

The React client exposes `/admin`. All admin API endpoints require a valid login and a server-side email allowlist. The navigation link only appears for permitted accounts.

Set `ADMIN_EMAILS` in the server environment to a comma-separated list of existing account email addresses, then restart the server. Do not expose this setting through `VITE_` variables. The local configuration includes the administrator requested for this project. No password or automatic user account is created.

Apply database migrations and regenerate the client before starting:

```sh
pnpm exec prisma migrate deploy
pnpm exec prisma generate
pnpm dev
```

## Programs

Administrators can create programs for Gym, Run, Cycling, Walk, Swimming, Hiking, Rowing, Yoga, and Other, edit training days/exercises, save drafts, publish/unpublish, and delete custom programs. Published programs are returned from `/api/programs` and displayed alongside the built-in catalog. Deleting a program does not delete users' saved routines or scheduled workouts. The 16 existing library programs are imported into the managed catalog and can also be edited or deleted. Edits override the bundled fallback version. Deletion archives the record and suppresses its bundled fallback so it does not reappear.

## Analytics definitions

- DAU: distinct authenticated users with a visible browser session today (UTC).
- WAU: distinct authenticated users over today and the preceding 6 UTC dates.
- MAU / active users: distinct authenticated users over today and the preceding 29 UTC dates.
- Inactive users: registered users minus MAU, including users who have never used the app since tracking started.
- Total registered users: current account count.
- Total visits: recorded browser sessions, including signed-out visits. A tab starts a new session after 30 minutes without a visible heartbeat. Reloading within that period reuses the session. Separate tabs count separately; this is not a unique-person count.
- Charts: actual registration dates and recorded active days over the last 30 days.

Tracking stores a random session UUID, optional account ID, timestamps, and a unique account/day record. No IP address or browser fingerprint is persisted. Tracking begins with deployment; historical usage and visits are not inferred from workout dates. Usage collection is best effort and never blocks the client interface. These are first-party product metrics, not bot-filtered traffic estimates.

Endpoints: `GET /api/admin/access`, `GET /api/admin/analytics`, `GET/POST /api/admin/programs`, `PUT/DELETE /api/admin/programs/:id`, and `POST /api/analytics/visit`. Public tracking does not grant admin permissions.

To import the existing library on another deployment, run `pnpm exec tsx prisma/import-programs.ts` from `server` after applying migrations. This import is idempotent and preserves existing edits and archived programs.
