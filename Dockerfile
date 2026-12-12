# ---- Build stage not needed (no transpilation) ----
FROM node:20-alpine

# Set working directory
WORKDIR /app

# Copy package files first for layer caching
COPY package.json package-lock.json ./

# Install production dependencies only
RUN npm ci --omit=dev

# Copy the rest of the application source
COPY . .

# Cloud Run injects PORT env var (default 8080); server.js already reads process.env.PORT
EXPOSE 8080

# Run as non-root for security
USER node

# Start the server
CMD ["node", "server.js"]
