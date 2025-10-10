FROM node:20-alpine

WORKDIR /app

# Install curl for healthcheck
RUN apk add --no-cache curl

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci --only=production

# Copy source and build
COPY tsconfig.json ./
COPY src ./src
RUN npm install -D typescript && npm run build

# Remove dev dependencies
RUN npm prune --production

# Create data directory
RUN mkdir -p /data

EXPOSE 8015

CMD ["node", "dist/index.js"]
