# ============================================
# EXTROLY API - Production Dockerfile
# ============================================
# Multi-stage build for optimized image size
# Node 20 LTS with Alpine Linux
# ============================================

# ---------------------------------------------
# Stage 1: Dependencies
# ---------------------------------------------
FROM node:20-alpine AS deps

WORKDIR /app

# Copy workspace configuration
COPY package*.json ./
COPY apps/api/package*.json ./apps/api/
COPY packages/contracts/package*.json ./packages/contracts/

# Install production dependencies only
# --legacy-peer-deps handles React 19 overrides
RUN npm ci --omit=dev --workspace=@extroly/api --legacy-peer-deps

# ---------------------------------------------
# Stage 2: Builder
# ---------------------------------------------
FROM node:20-alpine AS builder

WORKDIR /app

# Copy workspace files
COPY package*.json ./
COPY apps/api/package*.json ./apps/api/
COPY packages/contracts/package*.json ./packages/contracts/

# Install ALL dependencies (including devDependencies for build)
RUN npm ci --legacy-peer-deps

# Copy source code
COPY packages/contracts ./packages/contracts
COPY apps/api ./apps/api

# Build contracts package first
RUN npm run build --workspace=@extroly/contracts

# Build API (TypeScript compilation)
RUN npm run build --workspace=@extroly/api

# ---------------------------------------------
# Stage 3: Runtime
# ---------------------------------------------
FROM node:20-alpine AS runtime

# Set NODE_ENV to production
ENV NODE_ENV=production

# Add non-root user for security
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nestjs -u 1001

WORKDIR /app

# Copy production dependencies from deps stage
COPY --from=deps --chown=nestjs:nodejs /app/node_modules ./node_modules
COPY --from=deps --chown=nestjs:nodejs /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=deps --chown=nestjs:nodejs /app/packages/contracts/node_modules ./packages/contracts/node_modules

# Copy built application from builder stage
COPY --from=builder --chown=nestjs:nodejs /app/apps/api/dist ./apps/api/dist
COPY --from=builder --chown=nestjs:nodejs /app/packages/contracts/dist ./packages/contracts/dist

# Copy package.json files for workspace resolution
COPY --chown=nestjs:nodejs package*.json ./
COPY --chown=nestjs:nodejs apps/api/package*.json ./apps/api/
COPY --chown=nestjs:nodejs packages/contracts/package*.json ./packages/contracts/

# Switch to non-root user
USER nestjs

# Expose API port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=40s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000/health', (r) => {process.exit(r.statusCode === 200 ? 0 : 1)})"

# Start the application
CMD ["node", "apps/api/dist/main.js"]
