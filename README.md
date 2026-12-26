# X Feed Sheets

The posts of X (Twitter) profiles you follow, kept in your own Google Sheet and read as a table with filters, in English and Russian. A Tampermonkey script reads a profile on x.com in your own logged-in browser, the viewer on GitHub Pages shows the rows. No X API, no server, no secrets in code, $0. Live at https://daggerok.github.io/twitter/

<a id="toc"></a>

- [Contents](#english)
  - [How to use](#how-to-use)
  - [Features](#features)
  - [Troubleshooting](#troubleshooting)
  - [Getting started](#getting-started)
  - [Sheet columns](#sheet-columns)
  - [License](#license)
- [Оглавление](#russian)
  - [Как пользоваться](#kak-polzovatsya)
  - [Возможности](#vozmozhnosti)
  - [Если что-то не работает](#ne-rabotaet)
  - [Запуск для разработки](#zapusk)
  - [Столбцы таблицы](#stolbtsy-tablitsy)
  - [Лицензия](#licenziya)

---

<a id="english"></a>

<a id="how-to-use"></a>
## How to use

1. Open https://daggerok.github.io/twitter/ - 🚀 Get started shows the steps that are still open and ticks each one by itself:
   - Google OAuth Client ID: at https://console.cloud.google.com/ enable the Google Sheets API, set the OAuth consent screen to External with your email under Test users, create an OAuth client ID of type Web application with the authorized JavaScript origin `https://daggerok.github.io` and paste it
   - Connect Google: pick your account once; if Google says the app is not verified, press Advanced, then Go to, and allow the Sheets access
   - Google Sheet: press Create a spreadsheet, or paste the link of your own
   - Script: install Tampermonkey, in Chrome 138+ turn on Allow User Scripts in its extension details, give it access to both `x.com` and `daggerok.github.io`, press Install the script and reload the page
2. Log in to x.com in the same browser
3. Type a profile link or @handle in the field on top and press 👀: the profile opens on x.com, the 𝕏 sync badge in its corner scrolls it and writes the posts into your sheet, the viewer shows them
4. Keep the x.com tab on screen while it reads: a hidden tab pauses
5. Later press ↻ in the viewer to get the new posts, or leave Watch on and the x.com tab checks by itself
6. For another profile type its link and press 👀 again, every profile has its own tab in the sheet
7. On another computer install the script and connect Google there too, the sheet is the same; without the script you can still read what the sheet has

[back to contents](#toc)

<a id="features"></a>
## Features

**Toolbar**
- The field takes a profile link or @handle, Enter shows the posts already stored
- 👀 opens the profile in one x.com tab, always the same one, reads it and keeps watching; a pulsing dot says the profile is being watched, a press then ends it
- ↻ loads the posts from the sheet again and asks the open x.com tab of the profile to read the new ones, at most once in 10 minutes per profile
- ☁️ connects Google, 🔌 disconnects
- Export saves the filtered posts as CSV or JSON
- Two dots: the script runs in this browser, Google Sheets is connected; the button opens the Debug Console with the log
- The flag button switches English and Russian, the theme button light, dark and Auto, which follows your system at once
- Buttons that make no sense right now are dimmed, not hidden; only 🚀 goes away when the setup is done

**Table of posts**
- Columns Datetime, Type, Media, Post, Stats, URL and Hidden; a click on a name sorts, a second click turns the order around
- Text filters under the names: `a*b` or `a&b` finds a and later b, `a|b` finds either, letter case does not matter, spaces count, no quotes
- Type and Media filters are lists to tick: post, reply, repost, quote and pinned, photo, video, GIF and any media; every entry has a `!` twin that leaves such posts out
- A reply shows the words it answers as a quote above it
- A click on a media badge opens the photo, video, GIF or YouTube video big, arrow keys move to the next one, Esc closes; the mouse resting a second on it shows a preview
- 🙈 marks a post as noise and dims it, 👁 brings it back; the mark is kept in the sheet and a new read never resets it
- Stats: replies, reposts, likes, views and bookmarks, each read of a post refreshes them
- The slider makes the text smaller or bigger, the counter shows how many posts pass the filters, Clear filters empties them all

**Settings**
- Google Sheets: the account, the spreadsheet and the Client ID, hidden behind dots until 👁, with a copy button
- Script and posts files: install the script, Import a JSON file of posts, Export
- User preferences: theme, language and notifications
- Reset brings the view back to its defaults; with Full ticked it also forgets the Google setup and the local copies of the posts, the Google Sheet is never touched
- When the page serves a newer script than the installed one, a message under 👀 offers to install it

**Badge on x.com**
- ⬇ reads the posts newer than the ones the sheet has, or the whole profile when the sheet has none of it
- One read walks the tabs Posts, Replies and Reposts one after another
- 👀 Watch reloads the profile every 10 minutes and reads the new posts until you press it again or 🛑
- 🛑 stops a read, the next ⬇ finishes what a stopped one left out
- A read that loses the connection waits for it and never counts that as the end of the profile
- {} saves the posts of the last read as JSON, 🐞 saves the diagnostics
- ⚙ sets which tabs a read walks, the Watch interval, the pauses between scrolls and the limits of posts and minutes, which are off by default
- The Tampermonkey menu has a command that reads everything again down to the oldest post, your 🙈 marks stay

**Notifications**
- Off by default, 🔔 in the badge and in the settings is one switch
- One message when a read ends or a write to the sheet fails: a popup in the viewer when it is on screen, else a browser notification
- A Watch check that found nothing new stays silent

**Data**
- One spreadsheet, a tab `X-<handle>` per profile, one row per post
- The script writes to the sheet itself, 50 posts at a time, and the open viewer shows the new rows
- Without a Google sign-in the read posts wait in the script's storage, imported posts and 🙈 marks wait in this browser, all go to the sheet once Google is connected
- A copy of the posts stays in this browser, so they show without Google too
- The Google sign-in is kept in this browser until it expires, about an hour, then it renews by itself

[back to contents](#toc)

<a id="troubleshooting"></a>
## Troubleshooting

- The first dot is red: the script does not run on this page. Check that Tampermonkey has access to `daggerok.github.io` and to `x.com`, then install the script again and reload
- The install link shows code instead of the install page: Tampermonkey has no access to `daggerok.github.io`
- ↻ brings nothing new: no x.com tab shows the profile, or it was read less than 10 minutes ago; the Debug Console says which
- The badge says `paused (tab hidden)`: show that tab, X does not scroll a hidden one
- The Debug Console says `source: dom`, the badge `(dom)`: the script reads the cards on the screen because it does not see the answers of X, such rows have fewer fields. Update the script; if it stays, open an issue. The 🐞 file helps there, but it holds a sample of what X answered, so look into it before you attach it
- X answers with an error: the read waits 1, 2, 5, 10, then 15 minutes and tries again by itself
- To read a profile from a clean start delete its tab `X-<handle>` in the spreadsheet and press 👀
- The badge says `done: connection lost`: the posts stopped coming after the connection broke, press ⬇ again when it is back
- X shows only a limited part of a long profile, older posts are out of reach
- Automated collection is against the Terms of Service of X: use it for a few profiles, keep the slow default pauses, at your own risk

[back to contents](#toc)

<a id="getting-started"></a>
## Getting started

```bash
bun install -E
bun run serve        # the viewer on http://localhost:1234
bun test
bun run build        # the viewer and the script into dist/
bun run userscript   # only the script, dist/x-sync.user.js
```

- Stack: Bun, Parcel, React 19, Tailwind 4, no tsconfig; `src/` is the viewer, `userscript/` the Tampermonkey script, `shared/` what both use
- To connect Google locally add `http://localhost:1234` to the authorized JavaScript origins of the OAuth client
- How a read works: the script takes the answers of X that the page itself requests or has in its HTML, and falls back to the cards on the screen
- A change of the script needs a new `version` in `package.json`, Tampermonkey updates by it
- Keys and real X data stay out of the repo, `google.json` and `captures/` are ignored by git
- Pull requests run the tests and the build, a merge to `main` deploys to GitHub Pages together with the script: https://daggerok.github.io/twitter/x-sync.user.js

[back to contents](#toc)

<a id="sheet-columns"></a>
## Sheet columns

| Columns | What they hold |
|---|---|
| `id`, `url` | the post and its link; ids are text, they are too long for a number |
| `handle`, `author_name` | the profile |
| `created_at`, `lang` | when it was posted (UTC) and its language |
| `type`, `is_pinned` | `post`, `reply`, `repost` or `quote`, and whether it is pinned |
| `text` | the full text with links opened up; cut at 50,000 characters, the limit of a cell |
| `in_reply_to_id`, `in_reply_to_handle`, `in_reply_to_text` | the post a reply answers, its author and words |
| `conversation_id` | the conversation the post belongs to |
| `quoted_id`, `reposted_id`, `reposted_handle` | the quoted post, the reposted post and its author |
| `media`, `links` | JSON lists of photos, videos and GIFs, and of links |
| `likes`, `reposts`, `replies`, `quotes`, `bookmarks`, `views` | the counts at the last read |
| `first_seen_at`, `last_seen_at` | the first and the last read of the post |
| `hidden` | your 🙈 mark |

[back to contents](#toc)

<a id="license"></a>
## License

MIT, see [LICENSE](LICENSE)

[back to contents](#toc)

---

<a id="russian"></a>

Посты профилей X (Twitter), за которыми ты следишь, в твоей собственной Google Sheet и в виде таблицы с фильтрами, на английском и русском. Скрипт Tampermonkey читает профиль на x.com в твоём браузере, где ты вошёл, а страница на GitHub Pages показывает строки. Без X API, без сервера, без секретов в коде, $0. Работает на https://daggerok.github.io/twitter/

<a id="kak-polzovatsya"></a>
## Как пользоваться

1. Открой https://daggerok.github.io/twitter/ - 🚀 «Начало работы» показывает шаги, которые ещё не сделаны, и сам отмечает каждый:
   - Google OAuth Client ID: на https://console.cloud.google.com/ включи Google Sheets API, настрой OAuth consent screen как External со своей почтой в Test users, создай OAuth client ID типа Web application с authorized JavaScript origin `https://daggerok.github.io` и вставь его
   - «Подключить Google»: выбери аккаунт один раз; если Google пишет, что приложение не проверено, нажми Advanced, затем Go to и разреши доступ к Sheets
   - Таблица Google: нажми «Создать таблицу» или вставь ссылку на свою
   - Скрипт: установи Tampermonkey, в Chrome 138+ включи Allow User Scripts в сведениях о расширении, дай ему доступ и к `x.com`, и к `daggerok.github.io`, нажми «Установить скрипт» и перезагрузи страницу
2. Войди в x.com в том же браузере
3. Впиши ссылку на профиль или @handle в поле наверху и нажми 👀: профиль откроется на x.com, значок 𝕏 sync в его углу прокрутит ленту и запишет посты в твою таблицу, а страница их покажет
4. Держи вкладку x.com на экране, пока она читает: скрытая вкладка ждёт
5. Потом нажимай ↻ на странице, чтобы получить новые посты, или оставь слежение включённым, и вкладка x.com будет проверять сама
6. Для другого профиля впиши его ссылку и снова нажми 👀, у каждого профиля своя вкладка в таблице
7. На другом компьютере тоже установи скрипт и подключи Google, таблица та же; без скрипта можно читать то, что уже есть в таблице

[к оглавлению](#toc)

<a id="vozmozhnosti"></a>
## Возможности

**Панель**
- Поле принимает ссылку на профиль или @handle, Enter показывает уже сохранённые посты
- 👀 открывает профиль в одной вкладке x.com, всегда в той же, читает его и продолжает следить; пульсирующая точка говорит, что за профилем идёт слежение, тогда нажатие его выключает
- ↻ заново загружает посты из таблицы и просит открытую вкладку x.com с профилем прочитать новые, не чаще раза в 10 минут на профиль
- ☁️ подключает Google, 🔌 отключает
- Экспорт сохраняет отфильтрованные посты в CSV или JSON
- Две точки: скрипт работает в этом браузере, Google Sheets подключены; кнопка открывает «Консоль отладки» с журналом
- Кнопка с флагом переключает английский и русский, кнопка темы - светлую, тёмную и Авто, которая сразу следует за системой
- Кнопки, которые сейчас не имеют смысла, приглушены, а не спрятаны; уходит только 🚀, когда всё настроено

**Таблица постов**
- Столбцы «Дата и время», «Тип», «Медиа», «Пост», «Статистика», «Ссылка» и «Скрыт»; клик по названию сортирует, второй клик меняет порядок
- Текстовые фильтры под названиями: `a*b` или `a&b` находит a и дальше b, `a|b` находит любое из двух, регистр букв не важен, пробелы учитываются, кавычки не нужны
- Фильтры «Тип» и «Медиа» - списки с галочками: пост, ответ, репост, цитата и закреплён, фото, видео, GIF и любое медиа; у каждого пункта есть пара с `!`, которая убирает такие посты
- Над ответом цитатой показаны слова, на которые он отвечает
- Клик по значку медиа открывает фото, видео, GIF или видео YouTube крупно, стрелки ведут к следующему, Esc закрывает; если задержать на нём мышь на секунду, появится превью
- 🙈 отмечает пост как шум и приглушает его, 👁 возвращает; отметка хранится в таблице, и новое чтение её не сбрасывает
- Статистика: ответы, репосты, лайки, просмотры и закладки, каждое чтение поста их обновляет
- Ползунок делает текст мельче или крупнее, счётчик показывает, сколько постов прошло фильтры, «Сбросить фильтры» очищает все

**Настройки**
- Google Sheets: аккаунт, таблица и Client ID, скрыты точками, пока не нажать 👁, с кнопкой копирования
- «Скрипт и файлы постов»: установка скрипта, Импорт JSON-файла с постами, Экспорт
- «Настройки пользователя»: тема, язык и уведомления
- «Сброс» возвращает вид по умолчанию; с галочкой «Полный» он забывает ещё настройку Google и локальные копии постов, таблицу Google он не трогает
- Когда на странице лежит скрипт новее установленного, сообщение под 👀 предлагает его установить

**Значок на x.com**
- ⬇ читает посты новее тех, что есть в таблице, или весь профиль, если его в таблице ещё нет
- Одно чтение проходит вкладки Posts, Replies и Reposts одну за другой
- 👀 Watch перезагружает профиль каждые 10 минут и читает новые посты, пока не нажмёшь его снова или 🛑
- 🛑 останавливает чтение, следующее ⬇ дочитает то, что осталось от остановленного
- Чтение, у которого пропала связь, ждёт её и никогда не считает это концом профиля
- {} сохраняет посты последнего чтения в JSON, 🐞 сохраняет диагностику
- ⚙ задаёт, какие вкладки проходит чтение, интервал Watch, паузы между прокрутками и лимиты постов и минут, по умолчанию выключенные
- В меню Tampermonkey есть команда, которая читает всё заново до самого старого поста, твои отметки 🙈 остаются

**Уведомления**
- По умолчанию выключены, 🔔 на значке и в настройках - один переключатель
- Одно сообщение, когда чтение закончилось или запись в таблицу не удалась: всплывающее окно на странице, если она на экране, иначе уведомление браузера
- Проверка Watch, которая не нашла нового, молчит

**Данные**
- Одна таблица Google, вкладка `X-<handle>` на профиль, строка на пост
- Скрипт сам пишет в таблицу, по 50 постов, и открытая страница показывает новые строки
- Без входа в Google прочитанные посты ждут в хранилище скрипта, импортированные посты и отметки 🙈 ждут в этом браузере, всё уйдёт в таблицу после подключения Google
- Копия постов остаётся в этом браузере, поэтому они видны и без Google
- Вход в Google хранится в этом браузере, пока не истечёт, около часа, потом продлевается сам

[к оглавлению](#toc)

<a id="ne-rabotaet"></a>
## Если что-то не работает

- Первая точка красная: скрипт не работает на этой странице. Проверь, что у Tampermonkey есть доступ к `daggerok.github.io` и к `x.com`, затем установи скрипт заново и перезагрузи страницу
- Ссылка установки показывает код вместо страницы установки: у Tampermonkey нет доступа к `daggerok.github.io`
- ↻ не приносит нового: ни одна вкладка x.com не показывает этот профиль, или его читали меньше 10 минут назад; что именно, говорит «Консоль отладки»
- Значок пишет `paused (tab hidden)`: покажи эту вкладку, скрытую X не прокручивает
- «Консоль отладки» пишет `source: dom`, значок - `(dom)`: скрипт читает карточки с экрана, потому что не видит ответов X, в таких строках меньше полей. Обнови скрипт; если не помогло, открой issue. Там поможет файл 🐞, но в нём есть образец ответа X, поэтому загляни в него, прежде чем прикладывать
- X отвечает ошибкой: чтение ждёт 1, 2, 5, 10, затем 15 минут и пробует снова само
- Чтобы прочитать профиль с чистого листа, удали его вкладку `X-<handle>` в таблице и нажми 👀
- Значок пишет `done: connection lost`: после обрыва связи посты перестали приходить, нажми ⬇ ещё раз, когда связь вернётся
- X показывает только ограниченную часть длинного профиля, более старые посты недоступны
- Автоматический сбор противоречит условиям использования X: читай несколько профилей, оставь медленные паузы по умолчанию, на свой риск

[к оглавлению](#toc)

<a id="zapusk"></a>
## Запуск для разработки

```bash
bun install -E
bun run serve        # страница на http://localhost:1234
bun test
bun run build        # страница и скрипт в dist/
bun run userscript   # только скрипт, dist/x-sync.user.js
```

- Стек: Bun, Parcel, React 19, Tailwind 4, без tsconfig; `src/` - страница, `userscript/` - скрипт Tampermonkey, `shared/` - общее для обоих
- Чтобы подключить Google локально, добавь `http://localhost:1234` в authorized JavaScript origins OAuth-клиента
- Как идёт чтение: скрипт берёт ответы X, которые страница запрашивает сама или держит в своём HTML, а если их нет, читает карточки с экрана
- Изменение скрипта требует новой `version` в `package.json`, по ней Tampermonkey обновляется
- Ключей и настоящих данных X в репозитории нет, `google.json` и `captures/` git не видит
- Pull request запускает тесты и сборку, merge в `main` публикует страницу на GitHub Pages вместе со скриптом: https://daggerok.github.io/twitter/x-sync.user.js

[к оглавлению](#toc)

<a id="stolbtsy-tablitsy"></a>
## Столбцы таблицы

| Столбцы | Что в них |
|---|---|
| `id`, `url` | пост и ссылка на него; id записан текстом, для числа он слишком длинный |
| `handle`, `author_name` | профиль |
| `created_at`, `lang` | когда опубликован (UTC) и на каком языке |
| `type`, `is_pinned` | `post`, `reply`, `repost` или `quote`, и закреплён ли он |
| `text` | полный текст с раскрытыми ссылками; обрезан на 50 000 символов, это предел ячейки |
| `in_reply_to_id`, `in_reply_to_handle`, `in_reply_to_text` | пост, на который отвечает ответ, его автор и слова |
| `conversation_id` | беседа, к которой относится пост |
| `quoted_id`, `reposted_id`, `reposted_handle` | процитированный пост, репостнутый пост и его автор |
| `media`, `links` | списки JSON: фото, видео и GIF, и ссылки |
| `likes`, `reposts`, `replies`, `quotes`, `bookmarks`, `views` | счётчики на момент последнего чтения |
| `first_seen_at`, `last_seen_at` | первое и последнее чтение поста |
| `hidden` | твоя отметка 🙈 |

[к оглавлению](#toc)

<a id="licenziya"></a>
## Лицензия

MIT, см. [LICENSE](LICENSE)

[к оглавлению](#toc)
