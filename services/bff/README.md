# Lumen BFF

Второй сервис платформы. Единственная публичная точка API для веба и
Android: CORS, request id, валидация, агрегация поиска и мягкий fallback.

Сейчас BFF проксирует `/v1/search` в `services/connectors`. Бизнес-логика
каталога/медиатеки сюда не переезжает — для неё будут отдельные Java-сервисы.

## Запуск

Нужен запущенный `connectors` на `:8080`.

```bash
cd services/bff
npm ci
npm run dev
```

```bash
curl "http://localhost:8081/v1/search?q=nujabes&limit=5"
curl -s http://localhost:8081/healthz
curl -s http://localhost:8081/readyz
curl -s http://localhost:8081/metrics | head
```

Переменные:

| Переменная | По умолчанию |
|---|---|
| `HOST` | `0.0.0.0` |
| `PORT` | `8081` |
| `CONNECTORS_URL` | `http://127.0.0.1:8080` |
| `CONNECTORS_TIMEOUT_MS` | `6000` |
| `CORS_ORIGIN` | `*` |
| `LOG_LEVEL` | `info` |

Для локального клиента `CORS_ORIGIN=*`; в проде — конкретный origin.

## Тесты

```bash
npm test
npm run typecheck
npm run build
```

Тесты поднимают mock connectors на случайном порту и проверяют health,
search, CORS, валидацию, 502 при падении upstream и метрики.

## Docker

```bash
docker build -t lumen/bff:dev .
docker run --rm -p 8081:8081 \
  -e CONNECTORS_URL=http://host.docker.internal:8080 \
  lumen/bff:dev
```

## Метрики

- `lumen_bff_http_requests_total{route,method,status}`
- `lumen_bff_http_request_duration_seconds{route}`
- `lumen_bff_upstream_duration_seconds{outcome}`
- `lumen_bff_upstream_errors_total{code}`

## Граница ответственности

BFF не хранит треки, не проксирует аудио и не знает про плейлисты. Если
здесь появляется бизнес-логика — это сигнал выносить её в доменный сервис.

## Подключение приложения

1. Запусти `connectors` и `bff`.
2. В Lumen открой **Настройки → Lumen Cloud**.
3. Укажи адрес BFF и нажми **Проверить**, затем **Сохранить**.

Android в той же Wi-Fi: `http://<IP-компьютера>:8081` (например,
`http://192.168.1.10:8081`). Для ПК нужен HTTPS-адрес: страница WebView2
открывается по `https://lumen.local`, и браузер блокирует mixed content на
`http://127.0.0.1`. Для локальной проверки на ПК удобнее браузерная версия
Lumen; для постоянной работы — HTTPS-домен или туннель.

Пока Lumen Cloud выключен или недоступен, поиск автоматически идёт старым
прямым путём. Это не ломает офлайн-режим.
