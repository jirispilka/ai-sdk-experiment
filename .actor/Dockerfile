# Base image for Apify Actors
FROM apify/actor-node:20 AS builder

# Install dependencies
COPY package*.json ./
RUN npm install --include=dev --audit=false

# Copy source and build
COPY . ./
RUN npm run build && npm run build:actor

# Runtime image
FROM apify/actor-node:20

COPY package*.json ./
RUN npm --quiet set progress=false \
    && npm install --omit=dev --omit=optional \
    && echo "Installed NPM packages:" \
    && (npm list --omit=dev --all || true) \
    && echo "Node.js version:" \
    && node --version \
    && echo "NPM version:" \
    && npm --version \
    && rm -r ~/.npm

COPY --from=builder /usr/src/app/.next ./.next
COPY --from=builder /usr/src/app/public ./public
COPY --from=builder /usr/src/app/next.config.ts ./next.config.ts
COPY --from=builder /usr/src/app/dist-actor ./dist-actor
COPY --from=builder /usr/src/app/package.json ./package.json

COPY . ./

CMD ["node", "dist-actor/main.js"]
