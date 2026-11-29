# Laurdo client

React + TypeScript dashboard for exercising the Laurdo API. The structure follows Bulletproof React's feature-oriented approach: app shell, shared components and libraries, then separate features for auth, workouts, exercises, runs, habits, and progress.

## Run locally

1. Start the API in `server` (`pnpm dev`).
2. Copy `.env.example` to `.env` if you want to change the API URL.
3. Install dependencies and start this client:

   ```sh
   pnpm install
   pnpm dev
   ```

   Open `http://localhost:5173`. Vite proxies `/api` to `http://localhost:3000` for local development. The login screen includes a health check and a URL override.

## API flows covered

- Register, login, and logout with JWT invalidation.
- List global and personal exercises; create custom exercises in the `OTHER` category.
- Create, list, fetch, update and delete workouts, including nested exercises, notes and status.
- Record runs and view report-derived run history.
- Create habits, mark them complete, and inspect habit history and heatmap.
- Read consolidated progress and update date-specific nutrition.

The authenticated JWT is stored in browser local storage so it can be used across page reloads. Use Sign out to clear it.

## Browser routes

Pages use React Router: `/`, `/workouts`, `/activities`, `/insights`, `/nutrition`, `/profile`, and `/runs`. The old `/activity` and `/progress` paths redirect to their current names. Signing in preserves the requested URL.

For production hosting, serve `index.html` for unmatched frontend paths so refreshing a page such as `/profile` works. Keep `/api` requests routed to the API server. Vite development and preview already provide this SPA fallback.
