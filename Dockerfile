FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# sec-2026-10-15-01: runtime-only node_modules (devDeps with vulns must not enter prod image)
FROM node:24-alpine AS prod-deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

FROM node:24-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ARG NEXT_PUBLIC_CRYPTO_ENABLED
ENV NEXT_PUBLIC_CRYPTO_ENABLED=$NEXT_PUBLIC_CRYPTO_ENABLED
ARG NEXT_PUBLIC_ADSENSE_CLIENT
ENV NEXT_PUBLIC_ADSENSE_CLIENT=$NEXT_PUBLIC_ADSENSE_CLIENT
RUN npx prisma generate
RUN npm run build
RUN npx esbuild server.ts --bundle --platform=node --format=cjs --outdir=./dist --external:next --external:socket.io --external:next-auth

FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/dist/server.js ./custom-server.js

# Prisma generated client (output = src/generated/prisma)
COPY --from=builder /app/src/generated/prisma ./src/generated/prisma

# seo-2026-11-05: sitemap.ts baca redirect paths dari next.config.ts saat runtime
# (exclude URL 301 dari sitemap) — file harus ikut ke runtime image.
COPY --from=builder /app/next.config.ts ./next.config.ts

# Prisma schema + config (needed for migrate deploy)
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/prisma.config.ts ./prisma.config.ts

# Runtime-only node_modules (prisma CLI + runtime deps, no devDeps) — sec-2026-10-15-01
COPY --from=prod-deps /app/node_modules ./node_modules

USER nextjs
EXPOSE 3000
ENV PORT=3000
CMD ["node", "custom-server.js"]
