# twitch-village-mvp

OBS-оверлей для стрима: зрители чата отображаются персонажами внизу экрана.
Первое сообщение в чате вызывает игрока. Профили зрителей хранятся в локальной
SQLite, привязаны к каналу и переживают перезапуск виджета.

## Команды чата

<!-- commands:start -->

| Команда                 | Алиас                     | Действие                              |
| ----------------------- | ------------------------- | ------------------------------------- |
| `!bots [N]`             | `!боты [N]`               | добавить N ботов (только модераторам) |
| `!unbots`               | `!боты-`                  | убрать ботов (только модераторам)     |
| `!chop`                 | `!рубить`                 | зритель рубит деревья                 |
| `!plant`                | `!сажать`                 | зритель сажает растения               |
| `!mine`                 | `!шахта`                  | зритель добывает камни и руду         |
| `!fish`                 | `!рыбалка`                | зритель ловит рыбу                    |
| `!cook`                 | `!готовить`               | зритель готовит рыбу                  |
| `!me`                   | `!я`                      | эффект выделения зрителя (кд 30 мин)  |
| `!react`                | `!реакция`                | реакция зрителя (кд 3 с)              |
| `!отдыхать`             | `!rest`                   | прервать текущую работу зрителя       |
| `!donor add <login>`    | `!донор добавить <login>` | добавить донора (только модераторам)  |
| `!donor remove <login>` | `!донор удалить <login>`  | удалить донора (только модераторам)   |
| `!зима`                 | `!winter`                 | включить зиму                         |
| `!лето`                 | `!summer`                 | включить лето                         |
<!-- commands:end -->

Работа продолжается, пока зритель не отправит `!отдыхать` или задание не снято
через `cancelJob(userId)`.

## Кулдауны

Политики описаны в записях реестра `COMMANDS` (`src/lib/domain/chat-command.ts`)
как `access.cooldown`. `scope: "user"` — кд на зрителя, `"global"` — общий на
команду. Одинаковый id у нескольких команд создаёт группу с общим кд. Отказ
проходит молча; модераторы обходят кд, если у политики `exemptMods: true`.

## Новые эффекты

Эффекты описываются в `src/lib/game/effects/catalog.ts` и исполняются раннером
`effects/runner.ts`. Описание — список фаз; внутри фазы действия идут
параллельно. Готовые действия лежат в `effects/actions.ts`: панорама камеры,
зум, затемнение фона и проигрывание pixelfx. Пиксель-эффекты регистрируются в
`src/lib/game/fx/catalog.ts`.

Фоновые эффекты привязаны к позиции карты и живут, пока их не остановили: их
описывают `ambient: true` и фаза с бесконечной длительностью. Костёр запускается
через `game.spawnEffect({ id: CAMPFIRE_EFFECT_ID }, CAMPFIRE_POSITION)` и
отображается в слое карты, поэтому следует за камерой. Чатовые эффекты привязаны
к зрителю и запускаются через `game.playEffect(id, userId)`.

## Ассеты

Паки kenmi-art: [itch.io](https://kenmi-art.itch.io/cute-fantasy-rpg). Лицензии
запрещают перераспределение, поэтому файлы не лежат в git. Скачай или купи паки
и распакуй их в `static/local-assets/`. Затем выполни `pnpm assets:player-tools`
— команда создаст слои инструментов из `Player_Main_All.aseprite`.

## Разработка

```sh
pnpm install
pnpm dev       # http://localhost:5173
```

## Локальный сервер

```sh
pnpm start     # http://localhost:45123
```

`pnpm start` builds the app and applies pending migrations from the built
bundle. Do not run migrations separately: the database can advance past an older
bundle and the server will refuse to start.

Артефакт сборки не зависит от адреса. Переменные окружения (см. `.env.example`):
`TWITCH_CHANNEL` (обязательный, канал без `#`), `SQLITE_PATH` (по умолчанию
`data/app.db`), `PORT`, `LOG_LEVEL`. Файл `.env` подхватывается автоматически
через `--env-file-if-exists`. Без `TWITCH_CHANNEL` сервер не стартует.

SvelteKit выводит адрес запроса из заголовков. При прямом запуске по `http` без
reverse proxy remote-команды получают 403: адаптер считает протокол `https`. Для
локальной проверки используй прокси, который передаёт заголовок
`X-Forwarded-Proto` со значением `http`.

`OVERLAY_TOKEN` задаёт общий секрет для записи профилей. Без него сервер
работает в локальном режиме: запись доступна любому клиенту. Это допустимо
только на доверенном хосте.

## OBS

Добавь Browser Source с адресом `http://localhost:45123/`. Канал берётся из
обязательной переменной окружения `TWITCH_CHANNEL`. Фон страницы прозрачный;
размеры окна задаются в OBS. Масштаб персонажей можно задать параметром
`viewer_scale` (0.5–6), например `http://localhost:45123/?viewer_scale=3`.

## Scope

Use one Browser Source per channel. Two overlays at the same time are not a
supported case: concurrent profile writes are not reconciled. A second overlay
opened by mistake can overwrite a profile or a job.

## Публикация

Собери проект в CI и скопируй `build-node` на VPS. Задай `OVERLAY_TOKEN` длинной
случайной строкой. Перед node поставь nginx с HTTPS и передавай публичный адрес
в заголовках:

```nginx
location / {
    proxy_pass http://127.0.0.1:45123;
    proxy_set_header Host $http_host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
}
```

В `.env` задай `PROTOCOL_HEADER=x-forwarded-proto`. Добавь `?token=<секрет>` в
адрес Browser Source. Сервер обменяет параметр на HttpOnly-cookie и уберёт его
из адреса страницы. Последующие remote-запросы используют cookie. Запись без
разрешения возвращает 401 и не меняет базу.

WARNING: адрес с токеном — секрет. Не публикуй его и используй HTTPS. После
смены токена перезапусти сервер и обнови адрес в OBS. Чтение профилей остаётся
публичным.

## Проверки

```sh
pnpm test    # vitest
pnpm check   # svelte-check
pnpm format  # biome --write
pnpm lint    # biome + eslint
```
