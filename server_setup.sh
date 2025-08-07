#!/bin/bash

# Скрипт установки PRICEDOC на Selectel VDS
echo "🚀 Начинаем установку PRICEDOC..."

# 1. Обновление системы
echo "📦 Обновление системы..."
apt update && apt upgrade -y

# 2. Установка необходимых пакетов
echo "🔧 Установка зависимостей..."
apt install -y postgresql postgresql-contrib git nginx pm2

# 3. Проверка версий
echo "✅ Проверка версий:"
node --version
npm --version
psql --version

# 4. Настройка PostgreSQL
echo "🗄️ Настройка PostgreSQL..."
sudo -u postgres psql -c "CREATE DATABASE pricedoc;"
sudo -u postgres psql -c "CREATE USER pricedoc WITH PASSWORD 'pricedoc123';"
sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE pricedoc TO pricedoc;"

# 5. Создание папки для проекта
echo "📁 Создание структуры проекта..."
mkdir -p /var/www/pricedoc
cd /var/www/pricedoc

# 6. Создание .env файла
echo "⚙️ Создание переменных окружения..."
cat > .env << EOL
NODE_ENV=production
DATABASE_URL=postgresql://pricedoc:pricedoc123@localhost:5432/pricedoc
SESSION_SECRET=super-admin-secret-key-2024
PORT=3000
EOL

echo "🎉 Базовая настройка завершена!"
echo "Следующий шаг: загрузить код PRICEDOC на сервер"