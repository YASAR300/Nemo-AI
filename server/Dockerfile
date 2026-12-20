# Production Dockerfile for Nemo AI API Server
FROM node:20-alpine AS base

WORKDIR /app

ENV NODE_ENV=production

# Install production dependencies only
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Copy source code
COPY src ./src

# Non-root runtime user
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
USER appuser

EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:${PORT:-4000}/health || exit 1

# Run pending database migrations on deploy, then start Express
CMD ["sh", "-c", "npx node-pg-migrate up -m src/migrations && node src/server.js"]
