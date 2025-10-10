FROM node:20-alpine

WORKDIR /app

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

EXPOSE 8088

CMD ["node", "dist/index.js"]
