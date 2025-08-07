# Инструкция по развертыванию PRICEDOC на Ubuntu сервере

## Требования к серверу

- Ubuntu 20.04 LTS или новее
- Минимум 2 GB RAM
- 20 GB свободного места на диске
- Доступ к серверу через SSH с правами sudo

## 1. Подготовка сервера

### Обновление системы
```bash
sudo apt update && sudo apt upgrade -y
```

### Установка необходимых пакетов
```bash
sudo apt install -y curl wget git nginx ufw certbot python3-certbot-nginx
```

## 2. Установка Node.js и npm

### Установка Node.js 20.x
```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs
```

### Проверка установки
```bash
node --version  # должно показать v20.x.x
npm --version   # должно показать 10.x.x
```

## 3. Установка PostgreSQL

### Установка PostgreSQL
```bash
sudo apt install -y postgresql postgresql-contrib
```

### Настройка PostgreSQL
```bash
# Переключиться на пользователя postgres
sudo -u postgres psql

# В консоли PostgreSQL выполнить:
CREATE USER pricedoc WITH PASSWORD 'your_secure_password';
CREATE DATABASE pricedoc OWNER pricedoc;
GRANT ALL PRIVILEGES ON DATABASE pricedoc TO pricedoc;
\q
```

### Настройка подключений PostgreSQL
```bash
sudo nano /etc/postgresql/*/main/postgresql.conf
# Найти и раскомментировать:
listen_addresses = 'localhost'

sudo nano /etc/postgresql/*/main/pg_hba.conf
# Добавить строку:
local   pricedoc        pricedoc                                md5

# Перезапустить PostgreSQL
sudo systemctl restart postgresql
```

## 4. Клонирование и настройка проекта

### Создание пользователя для приложения
```bash
sudo adduser --disabled-password --gecos "" pricedoc
sudo usermod -aG www-data pricedoc
```

### Клонирование проекта
```bash
# Переключиться на пользователя pricedoc
sudo su - pricedoc

# Клонировать проект (замените на ваш репозиторий)
git clone https://github.com/your-username/pricedoc.git
cd pricedoc
```

### Установка зависимостей
```bash
npm install
```

## 5. Настройка переменных окружения

### Создание файла .env
```bash
nano .env
```

### Содержимое .env файла
```env
# Database
DATABASE_URL=postgresql://pricedoc:your_secure_password@localhost:5432/pricedoc
PGHOST=localhost
PGPORT=5432
PGUSER=pricedoc
PGPASSWORD=your_secure_password
PGDATABASE=pricedoc

# Session
SESSION_SECRET=your_very_long_random_session_secret_here

# SMTP настройки (для отправки email)
SMTP_USER=your_email@gmail.com
SMTP_PASSWORD=your_app_password

# SMS настройки (SMSC.ru)
SMSC_LOGIN=your_smsc_login
SMSC_PASSWORD=your_smsc_password

# Telegram Bot
SUPER_ADMIN_TELEGRAM_CHAT_ID=your_telegram_chat_id

# Production settings
NODE_ENV=production
PORT=3000
```

## 6. Настройка базы данных

### Выполнение миграций
```bash
npm run db:push
```

### Заполнение начальными данными (опционально)
```bash
npm run seed
```

## 7. Сборка проекта

### Сборка фронтенда и бэкенда
```bash
npm run build
```

## 8. Настройка PM2 (Process Manager)

### Установка PM2 глобально
```bash
sudo npm install -g pm2
```

### Создание файла конфигурации PM2
```bash
nano ecosystem.config.js
```

### Содержимое ecosystem.config.js
```javascript
module.exports = {
  apps: [{
    name: 'pricedoc',
    script: 'server/index.js',
    instances: 'max',
    exec_mode: 'cluster',
    env: {
      NODE_ENV: 'production',
      PORT: 3000
    },
    error_file: './logs/err.log',
    out_file: './logs/out.log',
    log_file: './logs/combined.log',
    time: true
  }]
};
```

### Создание папки для логов
```bash
mkdir logs
```

### Запуск приложения через PM2
```bash
pm2 start ecosystem.config.js
pm2 save
pm2 startup
```

## 9. Настройка Nginx

### Создание конфигурации Nginx
```bash
sudo nano /etc/nginx/sites-available/pricedoc
```

### Содержимое конфигурации Nginx
```nginx
server {
    listen 80;
    server_name your-domain.com www.your-domain.com;

    # Папка для статических файлов
    root /home/pricedoc/pricedoc/dist;
    index index.html;

    # Логи
    access_log /var/log/nginx/pricedoc_access.log;
    error_log /var/log/nginx/pricedoc_error.log;

    # Сжатие
    gzip on;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml application/xml+rss text/javascript;

    # Статические файлы
    location /uploads/ {
        alias /home/pricedoc/pricedoc/uploads/;
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    # API запросы
    location /api/ {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    # Все остальные запросы - SPA
    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

### Активация конфигурации
```bash
sudo ln -s /etc/nginx/sites-available/pricedoc /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

## 10. Настройка SSL сертификата

### Получение SSL сертификата от Let's Encrypt
```bash
sudo certbot --nginx -d your-domain.com -d www.your-domain.com
```

## 11. Настройка файрвола

### Настройка UFW
```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow ssh
sudo ufw allow 'Nginx Full'
sudo ufw enable
```

## 12. Настройка папки uploads

### Создание папки для загрузок
```bash
mkdir -p /home/pricedoc/pricedoc/uploads
sudo chown -R pricedoc:www-data /home/pricedoc/pricedoc/uploads
sudo chmod -R 755 /home/pricedoc/pricedoc/uploads
```

## 13. Мониторинг и логи

### Просмотр логов приложения
```bash
pm2 logs pricedoc
```

### Просмотр логов Nginx
```bash
sudo tail -f /var/log/nginx/pricedoc_access.log
sudo tail -f /var/log/nginx/pricedoc_error.log
```

### Мониторинг процессов
```bash
pm2 monit
```

## 14. Автоматическое обновление

### Создание скрипта обновления
```bash
nano /home/pricedoc/update.sh
```

### Содержимое скрипта обновления
```bash
#!/bin/bash
cd /home/pricedoc/pricedoc

# Остановить приложение
pm2 stop pricedoc

# Обновить код
git pull origin main

# Установить новые зависимости
npm install

# Выполнить миграции
npm run db:push

# Собрать проект
npm run build

# Запустить приложение
pm2 restart pricedoc

echo "Обновление завершено!"
```

### Сделать скрипт исполняемым
```bash
chmod +x /home/pricedoc/update.sh
```

## 15. Резервное копирование

### Создание скрипта резервного копирования
```bash
sudo nano /home/pricedoc/backup.sh
```

### Содержимое скрипта резервного копирования
```bash
#!/bin/bash
BACKUP_DIR="/home/pricedoc/backups"
DATE=$(date +%Y%m%d_%H%M%S)

# Создать папку для бэкапов
mkdir -p $BACKUP_DIR

# Бэкап базы данных
pg_dump -h localhost -U pricedoc pricedoc > $BACKUP_DIR/db_backup_$DATE.sql

# Бэкап файлов uploads
tar -czf $BACKUP_DIR/uploads_backup_$DATE.tar.gz /home/pricedoc/pricedoc/uploads

# Удалить старые бэкапы (старше 30 дней)
find $BACKUP_DIR -name "*.sql" -mtime +30 -delete
find $BACKUP_DIR -name "*.tar.gz" -mtime +30 -delete

echo "Резервное копирование завершено: $DATE"
```

### Настройка автоматического бэкапа через cron
```bash
crontab -e
# Добавить строку для ежедневного бэкапа в 3:00
0 3 * * * /home/pricedoc/backup.sh
```

## 16. Проверка работоспособности

### Проверка статуса всех сервисов
```bash
sudo systemctl status nginx
sudo systemctl status postgresql
pm2 status
```

### Проверка доступности сайта
```bash
curl -I http://your-domain.com
```

## Полезные команды для управления

### Перезапуск приложения
```bash
pm2 restart pricedoc
```

### Просмотр логов в реальном времени
```bash
pm2 logs pricedoc --lines 50
```

### Перезагрузка Nginx
```bash
sudo systemctl reload nginx
```

### Обновление SSL сертификата
```bash
sudo certbot renew --dry-run
```

## Устранение неполадок

### Если приложение не запускается
1. Проверьте логи: `pm2 logs pricedoc`
2. Проверьте переменные окружения в .env
3. Убедитесь что PostgreSQL запущен: `sudo systemctl status postgresql`

### Если сайт недоступен
1. Проверьте статус Nginx: `sudo systemctl status nginx`
2. Проверьте конфигурацию: `sudo nginx -t`
3. Проверьте логи Nginx: `sudo tail -f /var/log/nginx/error.log`

### Если база данных недоступна
1. Проверьте статус PostgreSQL: `sudo systemctl status postgresql`
2. Проверьте подключение: `psql -h localhost -U pricedoc -d pricedoc`
3. Проверьте настройки в .env файле

---

**Важно**: Замените все placeholder значения (your-domain.com, пароли, токены) на реальные данные перед развертыванием.