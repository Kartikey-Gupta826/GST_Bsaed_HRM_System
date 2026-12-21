# Playwright's official image already contains Chromium and its system libraries.
# The image tag MUST match the "playwright" version in package.json.
FROM mcr.microsoft.com/playwright:v1.66.1-jammy
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY src ./src
ENV NODE_ENV=production
EXPOSE 5000
CMD ["node", "src/server.js"]
