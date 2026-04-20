# ── Frontend Dockerfile — Multi-stage build ────────────────────────────────
# Stage 1: Build React app
FROM node:20-alpine AS builder

LABEL description="TrafficAI — React Dashboard Builder"

WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci --silent

COPY . .
ARG VITE_API_BASE=http://localhost:8000
ARG VITE_WS_BASE=ws://localhost:8000
ENV VITE_API_BASE=$VITE_API_BASE
ENV VITE_WS_BASE=$VITE_WS_BASE

RUN npm run build

# Stage 2: Serve with Nginx
FROM nginx:1.27-alpine AS production

COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s \
    CMD wget -qO- http://localhost/health || exit 1

CMD ["nginx", "-g", "daemon off;"]
