# Build the TypeScript server and generate its Prisma client.
FROM node:22-alpine AS builder
WORKDIR /app
RUN apk add --no-cache openssl && corepack enable && corepack prepare pnpm@10.32.1 --activate
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY prisma ./prisma
COPY prisma.config.ts tsconfig.json ./
COPY src ./src
RUN pnpm exec prisma generate && pnpm run build

# Install production dependencies independently of the build tools.
FROM node:22-alpine AS production-dependencies
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10.32.1 --activate
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --prod --frozen-lockfile --ignore-scripts

# Run the compiled server with PM2.
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN apk add --no-cache openssl && npm install --global pm2@5.4.3
COPY --from=production-dependencies --chown=node:node /app/node_modules ./node_modules
COPY --from=production-dependencies --chown=node:node /app/package.json ./package.json
COPY --from=builder --chown=node:node /app/dist ./dist
COPY --chown=node:node ecosystem.config.cjs ./ecosystem.config.cjs
ENV PM2_HOME=/tmp/.pm2
USER node
EXPOSE 3000
CMD ["pm2-runtime", "start", "ecosystem.config.cjs"]
