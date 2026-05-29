FROM node:20-alpine AS build

WORKDIR /app

ARG VITE_EDGIES_API_WS_URL=wss://edgies-api.lbr-labs.com/ws
ENV VITE_EDGIES_API_WS_URL=$VITE_EDGIES_API_WS_URL

RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/core/package.json packages/core/package.json
COPY packages/web/package.json packages/web/package.json

RUN pnpm install --frozen-lockfile

COPY packages/core packages/core
COPY packages/web packages/web

RUN pnpm --filter @edgies/web build

FROM nginx:1.27-alpine

COPY packages/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/packages/web/dist /usr/share/nginx/html

EXPOSE 80
