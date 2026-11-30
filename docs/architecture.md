# Lumen Platform — архитектура мультиязычного сервиса

> Статус: **предложение, не финальное решение**. Код не генерируется до подтверждения архитектуры.
> Дата: 2026-11-30.

## 0. Что есть сейчас

Lumen — локальный музыкальный плеер для Windows и Android:

- локальная фонотека, плейлисты, избранное, недавно прослушанное;
- единый поиск по SoundCloud, YouTube Music и Internet Archive;
- полноценное воспроизведение HLS-потоков, фоновое воспроизведение на Android;
- аудиокниги LibriVox с главами и офлайн-прослушиванием;
- караоке: текст из lyrics.ovh/LRCLIB, микрофон, подсветка строк;
- совместное радио: WebRTC + ntfy.sh;
- темы оформления, локальный профиль, вход/регистрация без сервера;
- Windows-оболочка WebView2 и Android-оболочка WebView с native-плеером.

Текущий стек:

| Слой | Технология |
|---|---|
| Веб-клиент | HTML, CSS, vanilla JavaScript, IIFE, ~8,9 тыс. строк `js/app.js` |
| Хранение на клиенте | IndexedDB, localStorage, service worker |
| Android | Java, WebView, `AssetServer`, `PlaybackService`, foreground service + wake lock |
| Windows | C#/.NET, WebView2, нативный loopback-прокси |
| Сборка | Python-скрипты, `aapt2/javac/d8/apksigner`, Inno Setup |
| Backend | **отсутствует** |

Отсюда важное следствие: это не «распил монолита». Это **выделение серверной платформы вокруг local-first клиента** по strangler-паттерну. Клиент должен продолжать работать без сети, а сервисы — добавлять поиск, синхронизацию, аналитику и рекомендации.

## 1. Принципы и границы

1. **Local-first остаётся.** Плеер, очередь, кэш, настройки и воспроизведение работают без backend. Сервер — ускоритель и источник общих данных, не обязательное условие запуска.
2. **Никакого серверного релея чужих потоков.** Аудио SoundCloud/YouTube не проксируется через Lumen: это нарушает ToS и создаёт юридический риск. C++-движок живёт **в клиенте**; серверный C++ используется только для public-domain аудиокниг/Archive и нормализации.
3. **Мало deployables, крепкие границы.** Не 30 nano-сервисов, а 9–10 сервисов/приложений. Один язык — один bounded context, а не «язык ради языка».
4. **Контракт раньше кода.** Protobuf/gRPC внутри, OpenAPI на edge, AsyncAPI для Kafka.
5. **Один владелец данных.** У каждого сервиса своя БД/схема; общих таблиц нет.
6. **Наблюдаемость с первого дня.** OTel SDK, `/metrics`, health/readiness, trace propagation, JSON-логи.
7. **Kotlin — клиент, не искусственный микросервис.** Kotlin-сервис появится только если появится продуктовая необходимость cross-device sync; Android + KMP уже закрывают обязательный Kotlin.
8. **Рекомендации — только opt-in.** Плейбек-события и ML не включаются по умолчанию; это отдельное согласие пользователя.

### Явные non-goals

- социальная сеть, лента подписок, комментарии;
- реклама, платежи, подписки, DRM;
- Spotify-каталог (в регионе недоступен без авторизации), VK удалён;
- серверная загрузка/раздача чужих треков;
- iOS-приложение в первой версии (KMP оставляет возможность).

## 2. Диаграмма компонентов

```mermaid
flowchart TB
    subgraph Clients["Клиенты"]
        Web["React / Next.js<br/>веб-плеер"]
        Android["Kotlin + Compose<br/>Android"]
        KMP["KMP shared<br/>models / API / auth"]
        Desktop["C# WebView2<br/>Windows"]
        NativeCore["C++ audio-core<br/>буфер, кодеки, DSP, JNI"]
        Android --- KMP
        Android --- NativeCore
        Desktop --- NativeCore
    end

    subgraph Edge["Edge"]
        Ingress["Ingress / CDN / WAF"]
        BFF["Node.js BFF<br/>Fastify + OpenAPI"]
        WS["Node.js realtime<br/>WebSocket + NATS"]
        Ingress --> BFF
        Ingress --> WS
    end

    subgraph Domain["Доменные сервисы"]
        Catalog["Java catalog-service<br/>метаданные, поиск, аудиокниги"]
        Library["Java library-service<br/>профили, плейлисты, избранное, прогресс"]
        Connectors["Go source-connectors<br/>SoundCloud / YouTube / Archive / LibriVox"]
        Rec["Python recommender<br/>FastAPI + model server"]
        MediaWorker["C++ audio-worker<br/>только public-domain аудио"]
    end

    subgraph DataPlatform["Data platform"]
        Kafka[("Kafka")]
        NATS[("NATS")]
        Flink["Scala Flink / Kafka Streams<br/>обогащение, индекс, фичи"]
        Airflow["Python Airflow<br/>ETL и batch"]
    end

    subgraph Storage["Хранилища"]
        PG[("PostgreSQL")]
        Redis[("Redis")]
        OS[("OpenSearch")]
        S3[("S3 / MinIO")]
        CH[("ClickHouse")]
    end

    Web --> BFF
    Android --> BFF
    Desktop --> BFF
    BFF --> Catalog
    BFF --> Library
    BFF --> Rec
    BFF --> WS
    WS --> NATS
    Catalog --> PG
    Catalog --> OS
    Library --> PG
    Rec --> Redis
    Connectors --> Catalog
    Connectors --> Kafka
    Kafka --> Flink
    Flink --> OS
    Flink --> CH
    Flink --> Redis
    Airflow --> S3
    Airflow --> CH
    MediaWorker --> S3
    Catalog --> S3
```

### Зоны ответственности по языкам

| Язык | Зона | Почему именно он |
|---|---|---|
| **C++** | `native/audio-core` — буферизация, HLS/HTTP, декодирование, resampling, crossfade, DSP караоке; `audio-worker` — нормализация public-domain аудиокниг | latency, память, детерминированный real-time, JNI/DLL для Android/Windows |
| **Python** | Airflow ETL, обучение/инференс рекомендаций, research-скрипты | зрелые data/ML-библиотеки, скорость итераций |
| **Java** | `catalog-service`, `library-service` на Spring Boot | транзакции, JPA/JDBC, зрелая экосистема, SLA |
| **Scala** | `data/flink-jobs` — Kafka Streams/Flink, обогащение, индексация, фичи | потоковая обработка, типизированные event-pipelines |
| **TypeScript/Node** | BFF, WebSocket realtime, React web | агрегация API, realtime, единый язык с фронтендом |
| **React** | веб-клиент, компонентная библиотека | UI, SSR/CSR, доступность |
| **Go** | `source-connectors`, `media-proxy` sidecar, CLI | высокая конкурентность, маленькие бинарники, простота эксплуатации |
| **Kotlin** | Android-клиент, KMP shared, JNI-обёртка C++ | Jetpack Compose, coroutines, KMP, JVM-совместимость |

## 3. Таблица сервисов

| Сервис | Язык | Назначение | Протокол | Хранилище | Ключевые SLA |
|---|---|---|---|---|---|
| `web` | React + TypeScript (Next.js) | веб-плеер, каталог, профиль, караоке, радио | HTTPS, WebSocket | браузерные IndexedDB/localStorage + BFF | LCP < 2,5 с; p95 UI < 100 мс |
| `android` | Kotlin + Compose + KMP | Android-клиент, фоновое воспроизведение | HTTPS/gRPC-web, WebSocket | Room/DataStore + локальный кэш | cold start < 2 с; ANR < 0,1% |
| `desktop` | C# WebView2 + C++ DLL | Windows-клиент | HTTPS, JS bridge | локальный кэш | запуск < 3 с |
| `bff` | Node.js/TypeScript (Fastify) | единая точка API, агрегация, auth, rate limit | REST/OpenAPI, gRPC клиент | Redis (сессии, кэш) | p95 < 120 мс; 99,9% |
| `realtime` | Node.js/TypeScript | WebSocket радио, presence, сигналинг | WebSocket, NATS | NATS, Redis | p95 < 200 мс; 99,5% |
| `catalog-service` | Java/Spring Boot | треки, артисты, альбомы, аудиокниги, поиск | gRPC + REST | PostgreSQL + OpenSearch + S3 | p95 поиска < 250 мс; 99,9% |
| `library-service` | Java/Spring Boot | профиль, плейлисты, избранное, прогресс книг | gRPC | PostgreSQL | p95 < 150 мс; 99,95% |
| `source-connectors` | Go | поиск/нормализация SoundCloud, YouTube, Archive, LibriVox; rate limits | Kafka + gRPC | Redis (кэш), S3 (сырые ответы) | свежесть < 5 мин; 99% |
| `media-proxy` | Go | range/HLS-кэш только для разрешённых источников, CORS, лимиты | HTTP | Redis, S3 | p95 < 100 мс; 99,9% |
| `audio-worker` | C++ | нормализация/транскодинг public-domain аудиокниг, waveform | gRPC + очередь | S3, PostgreSQL | очередь < 2 мин; 99% |
| `recommender` | Python/FastAPI | рекомендации и похожие треки, инференс | gRPC/REST | Redis, S3 (модели), ClickHouse | p95 < 80 мс; 99,5% |
| `data/flink-jobs` | Scala | обогащение событий, индекс OpenSearch, фичи | Kafka | Kafka, OpenSearch, ClickHouse | lag < 60 с; 99% |
| `data/airflow` | Python | batch ETL, обучение, отчёты | scheduler | S3, ClickHouse, PostgreSQL | daily SLA 06:00 |
| `native/audio-core` | C++ | общий аудиодвижок клиентов | C ABI/JNI/DLL | — | latency < 20 мс; memory < 30 МБ |

### Хранилища: обоснование

| Хранилище | Для чего | Почему |
|---|---|---|
| **PostgreSQL** | аккаунты, плейлисты, избранное, прогресс, метаданные, задания | ACID, зрелые миграции, JSONB для гибких полей |
| **Redis** | сессии, rate limit, кэш поиска, presence, фичи онлайн | низкая latency, TTL, pub/sub |
| **OpenSearch** | поисковый индекс треков/артистов/книг | морфология ru/en, fuzzy, агрегации; открытая лицензия |
| **S3/MinIO** | обложки, public-domain аудио, модели, экспорт | объектное хранилище, lifecycle, CDN |
| **ClickHouse** | плейбек-события, воронки, агрегаты для ML | колоночная аналитика на больших объёмах |
| **Kafka** | durable domain events, аналитика, индексация | replay, партиционирование, exactly-once в связке с Flink |
| **NATS** | эфемерный realtime: радио, presence | низкая latency, простая маршрутизация WebSocket |

## 4. Структура репозиториев

### Решение: **monorepo**

Причины:

- один продукт, одна команда, сквозные изменения контрактов;
- контракты и клиенты меняются одновременно, нужен atomic PR;
- проще CI с path-фильтрами, чем 10 репозиториев и 10 версий;
- единые Helm-шаблоны, линтеры, SBOM и security-политики.

Ограничение: monorepo не означает общий runtime. Каждый сервис собирается своим инструментом и деплоится отдельно.

```text
lumen-platform/
├── apps/
│   ├── web/                     # React + Next.js
│   ├── android/                 # Kotlin, Compose, KMP
│   └── desktop/                 # существующая C#/WebView2 оболочка
├── services/
│   ├── bff/                     # Node.js/TypeScript
│   ├── realtime/                # Node.js/TypeScript
│   ├── catalog/                 # Java/Spring Boot
│   ├── library/                 # Java/Spring Boot
│   ├── connectors/              # Go
│   ├── media-proxy/             # Go
│   ├── audio-worker/            # C++
│   └── recommender/             # Python/FastAPI
├── data/
│   ├── airflow/                 # Python DAGs
│   └── flink/                   # Scala jobs
├── native/
│   └── audio-core/              # C++17/20, CMake, JNI, DLL
├── contracts/
│   ├── proto/                   # Protobuf, buf.yaml
│   ├── openapi/                 # BFF public API
│   └── asyncapi/                # Kafka topics
├── deploy/
│   ├── compose/                 # локальный стек
│   ├── helm/                    # umbrella + base chart
│   └── k8s/                     # namespace, policies, secrets refs
├── tools/
│   ├── lumenctl/                # Go CLI
│   └── scripts/                 # build/release
├── docs/
│   ├── architecture.md
│   ├── adr/
│   └── runbooks/
├── .github/workflows/
└── Makefile                     # единые команды: make test, make up
```

## 5. Пошаговый план миграции

### Этап 0. Базовая линия (1 неделя)

- Зафиксировать текущее поведение: e2e-сценарии Android/Windows, playback, поиск, книги, караоке, радио.
- Вынести контракты `contracts/proto` и `contracts/openapi` (пока без реализации).
- Добавить OTel в клиенты: traceId на запросы, события playback start/stop/error.
- Ввести feature flags: `platform.search`, `platform.library`, `platform.recommendations`.

**Выход:** тесты-эталон и возможность включать новые пути по флагу.

### Этап 1. Шов BFF (2–3 недели)

- Поднять `bff` и `realtime` в K8s.
- BFF сначала проксирует **существующие клиентские вызовы** и отдаёт фичефлаги.
- React-клиент не переписываем: BFF подключается к текущему web/Android через тонкий адаптер.
- Включить rate limit, auth introspection, OTel, `/healthz`, `/metrics`.

**Риск:** BFF становится god-service. Мера: только агрегация/аутентификация, без бизнес-логики.

### Этап 2. Поиск и каталог — первый реальный вынос (4–6 недель)

- `source-connectors` (Go): SoundCloud, YouTube, Archive, LibriVox; кэш, rate limit, нормализация.
- `catalog-service` (Java): метаданные, поиск, выдача; PostgreSQL + OpenSearch.
- `data/flink-jobs` (Scala): индексация и обогащение.
- Клиент переключается на BFF поиска по флагу; при ошибке — старый прямой путь.

**Почему первым:** read-only, нет миграции пользовательских данных, легко откатить, сразу снимает главную боль — медленный/нестабильный поиск на телефоне.

### Этап 3. Профиль и медиатека (4–6 недель, опционально)

- `library-service` (Java): профиль, плейлисты, избранное, прогресс книг.
- Если cloud-аккаунты не нужны — сервис работает как **opt-in sync** поверх локальных данных.
- Миграция: экспорт IndexedDB → API, идемпотентные импорты, dual-read, затем dual-write.
- Auth: Keycloak/OIDC; локальный гостевой режим сохраняется.

**Риск:** потеря локальных данных. Мера: резервная копия, импорт без удаления, feature flag, обратимая миграция.

### Этап 4. Нативный аудиодвижок (6–8 недель)

- Вынести из JS/HLS в `native/audio-core` (C++): буфер, HTTP range, HLS, декодирование, crossfade, DSP караоке.
- Android: JNI + Kotlin-обёртка; Windows: DLL + C# P/Invoke.
- `audio-worker` (C++): только public-domain аудиокниги/Archive, нормализация и waveform.
- Серверный релей SoundCloud/YouTube **не делаем**.

**Риск:** JNI-утечки, падения нативного кода. Мера: sanitizers, fuzzing, crash reporting, fallback на текущий JS-плеер.

### Этап 5. Аналитика и ML (6–8 недель)

- `data/airflow` (Python): ETL, обучение, отчёты.
- `recommender` (Python): похожие треки/персональные подборки.
- `data/flink-jobs` (Scala): потоковые фичи.
- Плейбек-события — только после явного opt-in; без согласия рекомендации не включаются.

**Риск:** приватность и хрупкость ML. Мера: минимизация данных, TTL, offline-оценка, отключаемость.

### Этап 6. Kotlin/Compose клиент (8–12 недель)

- KMP shared: модели, API-клиент, auth, настройки.
- Compose UI вместо WebView; C++ core через JNI.
- Постепенная замена экранов, старый WebView остаётся fallback.

**Риск:** паритет функций. Мера: экран-за-экраном, screenshot-тесты, feature flags.

### Этап 7. Вывод старого монолита

- Удалить старые прямые вызовы после 2–4 недель стабильности.
- Оставить аварийный флаг отката на один релиз.

### Что мигрируем первым

**BFF + поиск/каталог.** Не auth, не плеер, не Android-переписывание. Причина: минимальный риск, максимальный эффект, нет пользовательских данных.

## 6. Скелеты проектов

> Полный рабочий код будет сгенерирован по одному сервису после подтверждения. Ниже — только структура и единый контракт здоровья/метрик.

### Общий контракт для каждого сервиса

- `GET /healthz` — liveness, без зависимостей.
- `GET /readyz` — readiness, проверяет БД/брокер.
- `GET /metrics` — Prometheus, RED-метрики.
- gRPC: `grpc.health.v1.Health`.
- OTel env: `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_SERVICE_NAME`.
- JSON-логи с `trace_id`, `span_id`, `service`, `level`.
- Dockerfile: multi-stage, non-root, distroless/alpine, `HEALTHCHECK`.

### Node.js BFF

```text
services/bff/
├── src/
│   ├── index.ts
│   ├── config.ts
│   ├── telemetry.ts
│   ├── routes/health.ts
│   ├── routes/search.ts
│   └── clients/catalog.grpc.ts
├── openapi/openapi.yaml
├── test/health.test.ts
├── Dockerfile
├── package.json
└── tsconfig.json
```

### Java catalog/library

```text
services/catalog/
├── src/main/java/com/lumen/catalog/
│   ├── CatalogApplication.java
│   ├── api/HealthController.java
│   ├── api/SearchController.java
│   ├── domain/
│   └── infrastructure/
├── src/main/resources/application.yml
├── src/test/java/
├── build.gradle.kts
└── Dockerfile
```

### Go connectors/media-proxy

```text
services/connectors/
├── cmd/connectors/main.go
├── internal/
│   ├── config/
│   ├── provider/soundcloud/
│   ├── provider/youtube/
│   ├── provider/archive/
│   └── telemetry/
├── api/proto/
├── Dockerfile
└── go.mod
```

### Python recommender/Airflow

```text
services/recommender/
├── app/
│   ├── main.py
│   ├── model.py
│   └── telemetry.py
├── tests/
├── pyproject.toml
└── Dockerfile

data/airflow/
├── dags/catalog_snapshot.py
├── dags/train_recommender.py
├── plugins/
└── Dockerfile
```

### Scala Flink

```text
data/flink/
├── build.sbt
├── src/main/scala/com/lumen/flink/
│   ├── EnrichmentJob.scala
│   ├── SearchIndexJob.scala
│   └── FeatureJob.scala
├── src/test/scala/
└── Dockerfile
```

### C++ audio-core/audio-worker

```text
native/audio-core/
├── CMakeLists.txt
├── include/lumen/audio/
│   ├── engine.h
│   └── dsp.h
├── src/engine.cpp
├── src/dsp.cpp
├── tests/
├── bindings/jni/
└── bindings/csharp/

services/audio-worker/
├── CMakeLists.txt
├── src/main.cpp
├── proto/audio.proto
└── Dockerfile
```

### Kotlin Android/KMP

```text
apps/android/
├── app/                    # Compose UI, playback service
├── shared/                 # KMP: models, API, auth, settings
├── native/                 # JNI wrapper for C++ core
├── build.gradle.kts
└── settings.gradle.kts
```

### React web

```text
apps/web/
├── app/                    # Next.js routes
├── components/player/
├── lib/api/
├── public/
├── tests/e2e/
└── package.json
```

## 7. Общие артефакты

### docker-compose (локально)

- postgres, redis, opensearch, minio, kafka, nats, keycloak;
- otel-collector, prometheus, grafana, tempo/loki;
- все сервисы с `depends_on` healthcheck;
- один `make up`, один `make down`.

### Helm

- umbrella chart `lumen-platform` + base library chart;
- Deployment, Service, Ingress, HPA, PDB, ServiceMonitor, NetworkPolicy;
- values per environment: `dev`, `staging`, `prod`;
- secrets через External Secrets/Vault, не в values.

### CI/CD

- GitHub Actions matrix по путям (`services/**`, `apps/**`, `native/**`, `contracts/**`);
- шаги: lint → unit → integration (Testcontainers) → contract (Pact/buf breaking) → build → SBOM → sign → push → Argo CD sync;
- кэш Gradle/npm/Go/CMake; отдельный job для Android APK и Windows installer.

### Тестирование

- unit — каждый сервис;
- integration — Testcontainers (Postgres/Kafka/Redis);
- contract — Pact между BFF и доменными сервисами, `buf breaking` для proto;
- e2e — Playwright для web, Compose UI tests для Android;
- load — k6 для поиска/стриминга;
- chaos — отключение Kafka/OpenSearch в staging.

## 8. Антипаттерны и подводные камни

### C++

- аллокации, мьютексы и блокирующий I/O в audio callback;
- сырые указатели и ручное владение буферами;
- несоблюдение ABI между JNI/DLL и клиентом;
- LGPL/GPL-кодеки без юридической проверки;
- отсутствие fuzzing/sanitizers для парсеров HLS/контейнеров.

### Python

- GIL и CPU-инференс в одном процессе с API;
- ноутбуки и `requirements.txt` без lock-файла в проде;
- batch-фичи, которые расходятся с online-фичами;
- Airflow для sub-second задач;
- pandas на данных, которые не влезают в память.

### Java

- «монолит в Spring Boot» вместо bounded context;
- N+1 запросы и ленивые коллекции в API;
- блокирующие вызовы в reactive-цепочке;
- общая БД между сервисами и distributed transactions;
- миграции без backward compatibility и rollback.

### Scala

- implicit-магия и overengineering эффектов;
- Spark/Flink для объёмов, которые переварит PostgreSQL;
- проблемы бинарной совместимости Scala-версий;
- «exactly-once» на словах без идемпотентного sink;
- сериализация case classes без схемы/registry.

### Node.js/TypeScript

- CPU-тяжёлый аудио/поиск в event loop;
- unbounded WebSocket-соединения и утечки подписок;
- BFF, который знает бизнес-логику домена;
- `any` и отсутствие runtime-валидации на границе;
- npm supply chain без lockfile/SBOM.

### React

- плеер в SSR и hydration mismatch;
- глобальный store на всё приложение;
- ререндер всего дерева на каждый тик времени;
- отсутствие code-splitting для тяжёлых экранов;
- accessibility как «потом».

### Go

- утечки goroutine без context cancellation;
- большие буферы и высокая нагрузка на GC в media path;
- интерфейсы «на будущее» и преждевременная абстракция;
- игнорирование ошибок/закрытия body;
- один гигантский `main` вместо internal-пакетов.

### Kotlin

- работа с БД/сетью в main thread;
- лишние recomposition в Compose;
- утечки KMP-платформенных объектов в shared-коде;
- глобальные coroutine scope без lifecycle;
- JNI-вызовы без обработки исключений и утечек ссылок.

### Кросс-языковые

- 7 языков без golden path и шаблонов → операционный ад;
- nano-services и синхронные цепочки → distributed monolith;
- общая БД и «временные» прямые запросы;
- отсутствие contract tests;
- секреты в env/репозитории;
- серверный прокси чужих потоков.

## 9. Что нужно подтвердить

1. **Масштаб и хостинг.** 10 тыс., 100 тыс. или 1 млн MAU? Свой K8s, облако или VPS?
2. **Local-first или cloud-аккаунты.** Оставляем гостевой режим и добавляем opt-in sync — или нужен полноценный аккаунт с серверной медиатекой?
3. **Рекомендации.** Включаем opt-in плейбек-события и ML — или пока не делаем?
4. **Первый сервис.** Начинаем с BFF + поиска/каталога (рекомендую) или сразу с Android/Kotlin?
5. **Репозиторий.** Monorepo `lumen-platform` отдельно или `services/` внутри существующего `Monadei/lumen-music`?

## 10. Статус реализации

- **Готово:** `services/connectors` (Go) — SoundCloud, Internet Archive, Apple previews; `/healthz`, `/readyz`, `/metrics`, `/v1/search`; OpenAPI, Dockerfile, unit-тесты. Проверено живым запросом: `nujabes`, по 3 результата от каждого провайдера.
- **Готово:** `services/bff` (Node.js/TypeScript) — `/v1/search`, `/healthz`, `/readyz`, `/metrics`, CORS, request id, таймауты и отображение ошибок upstream в 502/504. Проверено live: BFF → connectors, `nujabes` → 6 результатов, по 2 от каждого провайдера.
- **Готово:** клиентская интеграция — настройки **Lumen Cloud**, проверка `/healthz` + тестовый поиск, облачный поиск с fallback на прямой путь. На Android адрес BFF задаётся вручную (LAN/Wi-Fi), на ПК нужен HTTPS из-за mixed content WebView2.
- **Следующий шаг:** Java `catalog-service` + PostgreSQL/OpenSearch.
- **Отложено:** рекомендации, Kafka/Flink/ClickHouse и Airflow — не включаем, пока нет реальной необходимости и согласия на сбор плейбек-событий.
- **Репозиторий:** monorepo в `Monadei/lumen-music`, каталог `services/`.
