# Container image for CareSlot (used by Railway)
FROM node:22-slim

WORKDIR /app

# Install dependencies first (cached layer)
COPY package*.json ./
RUN npm install --no-audit --no-fund

# Copy the project and build the React bundle (client/public/app.js)
COPY . .
RUN npm run build

# The hosting platform (Railway) provides the PORT variable at run time
ENV NODE_ENV=production
USER node

# Start the server right away so the health check (/api/health) passes quickly.
# Database migrations are run once by hand: npm run migrate
CMD ["npm", "start"]
