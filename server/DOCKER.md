# Build and push the Laurdo server image

The server Dockerfile builds the TypeScript application and Prisma client, then runs the production server using PM2. The React client is deployed separately.

## Build the image

From the project root:

```bash
docker build --platform linux/amd64 -t pankajlabs/laurdo-server:v1 ./server
```

If your terminal is already in the `server` directory, use `.` as the build context:

```bash
docker build --platform linux/amd64 -t pankajlabs/laurdo-server:v1 .
```

The platform flag builds an image for an AMD64 Linux host. Use the platform required by your deployment host.

## Create the Docker Hub repository

Create a repository named `laurdo-server` under the `pankajlabs` Docker Hub account. Choose its visibility according to whether the image should be public or private.

## Sign in

```bash
docker login
```

Follow the browser authentication prompt. If Docker reports `pass not initialized`, set up its Linux credential store:

1. Run `gpg --full-generate-key` and create an encryption-capable key. Keep the passphrase private.
2. Run `gpg --list-secret-keys --keyid-format LONG` and copy the key ID or fingerprint.
3. Run `pass init YOUR_KEY_ID`, replacing `YOUR_KEY_ID` with your own key ID or fingerprint.
4. Run `docker login` again.

Do not commit Docker credentials, GPG private keys, or environment files to the repository.

## Push the image

```bash
docker push pankajlabs/laurdo-server:v1
```

For each release, replace `v1` in both the build and push commands with a new version tag. Check Docker Hub to confirm the tag was uploaded.

## Deployment configuration

The container listens on port `3000` by default; set `PORT` if your hosting provider requires another port. Supply `DATABASE_URL`, `JWT_SECRET`, and `CORS_ORIGINS` as runtime environment variables, not as image contents. See `.env.example` and `SECURITY.md` for the settings and production requirements. Run Prisma migrations against the target database separately before starting a new release; this runtime image does not contain the Prisma CLI or migration files. Use `prisma migrate deploy`, not `prisma migrate dev`, against production.

The server uses secure cookies in production, so serve it over HTTPS and deploy the frontend and API on the same site. Pushing an image does not deploy it or configure the database.
