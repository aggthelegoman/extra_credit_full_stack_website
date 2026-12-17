FROM node:20-alpine

WORKDIR /app

# Install dependencies first (better layer caching)
COPY package*.json ./
RUN npm install --omit=dev

# Copy app source
COPY . .

ENV PORT=3000
EXPOSE 3000

CMD ["npm", "start"]
