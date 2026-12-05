# Hugging Face Space (Docker) for CareSlot
FROM node:22-slim

WORKDIR /app

# Install dependencies first (cached layer)
COPY package*.json ./
RUN npm install --no-audit --no-fund

# Copy the project and build the React bundle (client/public/app.js)
COPY . .
RUN npm run build

# Hugging Face expects the app on port 7860
ENV NODE_ENV=production
ENV PORT=7860
EXPOSE 7860

# Hugging Face runs containers as user 1000 (the "node" user)
USER node

# Apply any new migrations (safe to repeat), then start the server
CMD ["sh", "-c", "npm run migrate && npm start"]
