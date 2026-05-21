FROM node:20-alpine

WORKDIR /app

# Спочатку копіюємо файли залежностей
COPY package*.json ./

# Встановлюємо всі пакети, включаючи nodemon
RUN npm install

# Копіюємо решту коду додатка
COPY . .

# Відкриваємо порти додатка (3000) та відлагоджувача Chrome (9229)
EXPOSE 3000 9229

# За замовчуванням запускаємо в dev-режимі
CMD ["npm", "run", "dev"]