# Lumen source connectors

Первый сервис платформы. Нормализует поиск по внешним каталогам и отдаёт
клиенту единый список треков. Внутренний сервис: публичный вход — через BFF.

## Провайдеры

| Провайдер | Что отдаёт | Playable |
|---|---|---|
| SoundCloud | метаданные трека, HLS-поток резолвится клиентом | да, если `streamable` |
| Internet Archive | метаданные записи | нет, нужен второй запрос за файлом |
| Apple Music | 30-секундное превью | да |

YouTube-провайдер появится отдельным PR: сейчас его поиск в клиенте остаётся
прежним, сервис не ломает этот путь.

## Запуск

```bash
cd services/connectors
go run ./cmd/connectors
```

```bash
curl "http://localhost:8080/v1/search?q=nujabes&limit=5"
curl -s http://localhost:8080/healthz
curl -s http://localhost:8080/metrics | head
```

Переменные окружения:

| Переменная | По умолчанию |
|---|---|
| `ADDR` | `:8080` |
| `SOUNDCLOUD_CLIENT_ID` | публичный dev client id |
| `SEARCH_TIMEOUT` | `5s` |
| `CORS_ORIGIN` | пусто (CORS выключен) |
| `LOG_LEVEL` | `info` |

## Тесты

```bash
go test ./...
```

## Docker

```bash
docker build -t lumen/connectors:dev .
docker run --rm -p 8080:8080 -e CORS_ORIGIN='*' lumen/connectors:dev
```

## Ограничения

- сервис не проксирует аудио и не обходит блокировки CDN;
- Apple отдаёт только превью;
- Archive требует отдельного резолва аудиофайла;
- SoundCloud client id может быть отозван — задайте свой через env.

## Метрики

- `lumen_http_requests_total{route,method,status}`
- `lumen_http_request_duration_seconds{route}`
- `lumen_search_duration_seconds{outcome}`
- `lumen_search_provider_results_total{provider,outcome}`
