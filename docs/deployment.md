# Запуск через systemctl

Инструкция рассчитана на Linux с systemd, например Debian 12 или Ubuntu 24.04. На macOS используйте [локальный запуск](../README.md). Для службы потребуется доступ к sudo.

Приложение однопользовательское. Служба принимает запросы только на `127.0.0.1:8000`. Все, кто имеет доступ к приложению, могут менять общую библиотеку. Для подключения к удалённому серверу ниже приведён вариант через SSH.

## 1. Подготовка

Скопируйте проект на сервер и откройте каталог, где находится `app.py`. Установите Python и создайте отдельного системного пользователя. Команду `useradd` достаточно выполнить один раз.

```bash
sudo apt-get update
sudo apt-get install -y python3 python3-venv curl
sudo useradd --system --user-group --home-dir /var/lib/chess-trainer --shell /usr/sbin/nologin chess-trainer
sudo install -d -m 755 /opt/chess-trainer/data
sudo cp -R static templates /opt/chess-trainer/
sudo cp app.py database.py opening.py training.py statistics_manager.py requirements.txt /opt/chess-trainer/
sudo cp data/examples.pgn data/schema.sql /opt/chess-trainer/data/
sudo python3 -m venv /opt/chess-trainer/.venv
sudo /opt/chess-trainer/.venv/bin/python -m pip install -r /opt/chess-trainer/requirements.txt
```

## 2. Установка службы

Из исходного каталога проекта выполните команды

```bash
sudo install -m 644 deploy/chess-trainer.service /etc/systemd/system/chess-trainer.service
sudo systemd-analyze verify /etc/systemd/system/chess-trainer.service
sudo systemctl daemon-reload
sudo systemctl enable --now chess-trainer
sudo systemctl status chess-trainer --no-pager
curl -fsS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8000/
```

Ожидаемый статус службы — `active (running)`, ответ приложения — `200`. Служба запускает Gunicorn с одним рабочим процессом. Незавершённая тренировка хранится в браузере и переживает перезапуск службы.

Systemd создаёт каталог `/var/lib/chess-trainer` для базы и даёт службе доступ на запись. Код расположен в `/opt/chess-trainer`. По умолчанию сервер получает собственную базу с примерами.

## 3. Подключение

Если браузер и служба на одном компьютере, откройте [127.0.0.1:8000](http://127.0.0.1:8000). Для удалённого сервера выполните на своём компьютере команду, подставив имя пользователя и адрес сервера

```bash
ssh -N -L 8080:127.0.0.1:8000 user@server
```

Пока подключение открыто, тренажёр доступен по адресу [127.0.0.1:8080](http://127.0.0.1:8080).

## 4. Управление

```bash
sudo systemctl stop chess-trainer
sudo systemctl start chess-trainer
sudo systemctl restart chess-trainer
sudo journalctl -u chess-trainer -n 50 --no-pager
```

Если служба не стартует, проверьте журнал, наличие `/opt/chess-trainer/.venv/bin/gunicorn` и доступность порта 8000. После изменения файла службы выполните `sudo systemctl daemon-reload`, затем перезапустите службу.

## 5. Резервная копия

Остановите службу на время копирования файла SQLite. Команды создают копию с датой в домашнем каталоге и запускают приложение снова.

```bash
sudo systemctl stop chess-trainer
sudo cp /var/lib/chess-trainer/chess.db "$HOME/chess-$(date +%Y%m%d-%H%M%S).db"
sudo systemctl start chess-trainer
```

Чтобы обновить приложение, скопируйте новые исходные файлы, установите зависимости и перезапустите службу. Файл базы находится отдельно от кода.
