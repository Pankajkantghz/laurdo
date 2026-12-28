# Laurdo on Cloudflare

The frontend deploys to Pages, public exercise media comes from R2, and the existing Node API and PostgreSQL database remain separately hosted. GitHub is already configured as the `origin` remote. No cloud resources are created by these files.

## 1. Create the R2 bucket

In Cloudflare, create a Standard R2 bucket and connect a custom domain such as `media.example.com` under its public access settings. Use a domain you control on Cloudflare DNS. Keep personal workout exports in a separate private bucket if you add exports later.

Create an R2 API token with read/write access to this bucket. Install the AWS CLI and configure its credentials locally using the token's access key ID and secret access key. Never commit those credentials.

From the repository root, set `R2_ACCOUNT_ID` and `R2_BUCKET` in your shell. Run `pnpm --dir client media:r2` to preview the upload. Then run `pnpm --dir client media:r2 --execute` to upload. The command preserves remote objects and uses the same paths as the app. Review the preview first.

The local media directories and original source folders are excluded from Git. Keep a separate backup of the originals and the generated media before removing local copies. A fresh checkout needs the media restored locally for offline previews and uploads.

## Storage by environment

| Environment | Media source | Example bucket / domain |
| --- | --- | --- |
| Local | `client/public/{exercises,exercise-corrections,movement}` | No cloud bucket |
| Staging | Separate public R2 bucket | `laurdo-exercise-media-staging` / `media-staging.example.com` |
| Production | Separate public R2 bucket | `laurdo-exercise-media` / `media.example.com` |

For staging, create the staging bucket and connect its own custom domain. Create a read/write token scoped to that bucket, then configure a separate AWS CLI profile:

```bash
aws configure --profile laurdo-r2-staging
export R2_ACCOUNT_ID=YOUR_CLOUDFLARE_ACCOUNT_ID
unset R2_BUCKET
pnpm --dir client media:r2:staging           # preview only
pnpm --dir client media:r2:staging --execute # upload to staging
```

The staging command defaults to `laurdo-exercise-media-staging` and the `laurdo-r2-staging` profile. Override them with `R2_STAGING_BUCKET` and `R2_STAGING_PROFILE` if needed. If production uses a custom bucket name, set `R2_PRODUCTION_BUCKET` to it for the staging name check. Keep credentials outside Git.

For a Pages preview deployment, set the **Preview** environment variables to `VITE_MEDIA_BASE_URL=https://media-staging.example.com`, `VITE_API_URL=/api`, and `API_ORIGIN=https://api-staging.example.com`. Set **Production** to the production media and API origins. Use a separate staging API and database, and allow the staging frontend origin in its CORS settings. Local development uses local media when `VITE_MEDIA_BASE_URL` is unset.

Cloudflare preview variables apply to preview deployments. If you need a stable staging site, use a dedicated staging Pages project or a branch alias. Only publish media intended to be public.

## 2. Create the Pages project

Connect the GitHub repository in Workers & Pages. Select the production branch and use these settings

| Setting | Value |
| --- | --- |
| Root directory | `client` |
| Build command | `pnpm build:pages` |
| Output directory | `dist` |
| Build variable | `VITE_MEDIA_BASE_URL=https://media.example.com` |
| Runtime variable | `API_ORIGIN=https://api.example.com` |

Replace the example domains. `API_ORIGIN` is the HTTPS origin of the running Laurdo server, without `/api`. The Pages function forwards `/api/*` to it, keeping browser cookies on the Pages site. Set the same variables for preview deployments if needed. Leave `VITE_API_URL` unset or set it to `/api`.

On the API server set `NODE_ENV=production` and add the exact Pages or custom frontend origin to `CORS_ORIGINS`. Keep the database URL and session secrets on the API server. Apply Prisma migrations before deploying server changes. Use the custom frontend domain for production and test sign-in, refresh and workout saving there.

## 3. Connect DNS and verify

Add the frontend custom domain in Pages and enable HTTPS. Check a deep link such as `/workouts`, `/api/auth/csrf`, and a real exercise thumbnail and video at the R2 domain. Configure R2 cache rules for public media and monitor usage in the Cloudflare dashboard. R2 usage beyond its free allowance can incur charges.

Cloudflare references

- [Pages Git integration](https://developers.cloudflare.com/pages/get-started/git-integration/)
- [R2 custom domain and caching](https://developers.cloudflare.com/cache/interaction-cloudflare-products/r2/)
- [R2 pricing](https://developers.cloudflare.com/r2/pricing/)
