# PriceLupa UI review

## Brief and plan

Audience: a buyer checking a supplier's new price list. The first screen must expose actual file inputs, comparison settings and the result area. This is a working tool, not a marketing landing page.

Tokens: paper `#FFFFFF`, canvas `#F5F7FA`, graphite `#242B36`, secondary text `#5D6878`, border `#DCE2EA`, cobalt `#2757CD`. Status colors retain distinct semantics for price increases, decreases and assortment changes. One locally bundled Manrope family, weights 400/500/600. Tabular numerals for money. Spacing follows 4/8/12/16/20/24/32/40/48/64.

Layout: left-aligned title, two genuine import panels, a shared compare action, then a wide report table. Small screens stack the imports and keep horizontal scrolling inside the table only.

```
Brand                                      Help / Pricing
Comparison title                             Load example
Old price list                 New price list
File + column mapping          File + column mapping
Matching setting                                Compare
Results / empty state
Counts and table filters                      CSV / Excel
Product                  Old     New     Change    Status
FAQ | pricing | privacy and related tools
```

Plan critique: a cobalt dashboard with four identical stat cards would still be a generic dashboard. Replace those cards with a single quiet metrics row. The visual emphasis belongs to product names, right-aligned prices and the old/new file relationship. Delete the illustrative graph, rotated panels, eyebrows and decorative step numbers. Keep genuine validation and data-driven status labels.

## Procedure

- [x] Read frontend-design, unslop-ui, surface tokens and run the unslop loader.
- [x] Count the original source with `count_tells.py --surface src`.
- [x] Read copy/chrome and define a task-specific layout before editing.
- [x] Pass 1: redesign layout, typography and visual hierarchy.
- [x] Pass 2: unslop copy/chrome/surface without changing algorithms or input/output flows.
- [x] Recount, review source diff and render at 1440px / 390px.
- [x] Build, tests and parent browser QA.

Initial heuristic count: **84**. The counter misses Russian uppercase labels, the static status dot, decorative arrows and most of the illustrative UI. Manual verdict: **heavy**. Counter details and final report follow after implementation.

## Validation and separation of passes

Pass 1 removed the promotional hero, the static illustration, the step-by-step marketing block and isolated metric cards. It changed layout, typography and palette under frontend-design. An actual empty report now occupies the result area. All import/export IDs and data algorithms remain intact.

Pass 2 changed only copy and decorative chrome, removed an unnecessary heading wrapper and the obsolete navigation-description CSS. It did not change palette, font sizes, layout, limits, calculations, state transitions or file handling. The only change in `compare.js` is punctuation in an error message. HTML canonical, description, robots and sitemap remain present; share metadata now names the actual tool.

Counts from the same command (`count_tells.py --surface C:\Users\remardo\webprojects\pricecompare\src`): original **84**, after frontend-design **9**, after unslop **1**. Raw results are in `design-before.json`, `design-pass1.json` and `design-after.json`. The remaining hit is useful file data, not a decorative live-state claim.

Validation: `npm test` **10/10**, `npm run build` **passed**. Parent Playwright checks passed CSV and XLSX import, leading-zero SKU, counts, filtering, search, CSV/XLSX exports and the loaded table. Parent visual review confirmed the actual tool is in the first screen. Axe WCAG A/AA found **0 violations** in empty and populated states (baseline had 49 low-contrast elements). Local UI review: 1440px desktop, 360/390/768px without page overflow, no page errors. Main text is 14px, helpers 12–13px; fonts are local Manrope Cyrillic/Latin 400/500/600.

## Unslop report

Counter rows use exact heuristic numbers. U3/U4/U8 rows are manual counts of the explicitly reviewed source strings, not a claim that the regex detects them.

| Rule | Before | After | Kept |
|---|---:|---:|---:|
| U1 eyebrow (counter) | 1 | 0 | 0 |
| U2 decorative numbering | 5 | 0 | 0 |
| U3 metric subtitles (manual) | 4 | 0 | 0 |
| U4 file replacement instruction (manual) | 1 | 0 | 0 |
| U6 status string | 3 | 1 | 1 |
| U8 slogans in hero/result/pricing headings (manual) | 3 | 0 | 0 |
| U9 badge word (counter) | 0 | 0 | 0 |
| U10 status dot (counter) | 0 | 0 | 0 |
| U11 emoji / icon tile (counter) | 0 | 0 | 0 |
| U12 chart-type title | 0 | 0 | 0 |
| U13 reading instructions | 0 | 0 | 0 |
| U15 chart scaffolding (counter) | 0 | 0 | 0 |
| U16 legend | 0 | 0 | 0 |
| unslop 13 em dash (counter) | 11 | 0 | 0 |
| U17 gradient or glow | 1 | 0 | 0 |
| U18 off-scale spacing | 63 | 0 | 0 |
| U19 extra-heavy weight | 0 | 0 | 0 |
| U20 motion (counter) | 0 | 0 | 0 |

**Rewritten.** Pass 1 changed structure and introduced the working title/empty state. Main visible replacements: “Два прайса. Все изменения на виду.” / “Что изменилось в вашем прайсе?” → “Сравнение прайс-листов” (U8); “Изменения под контролем” → “Результат сравнения” (U8); “Сверка прайсов, которая окупает время.” → “Тарифы” (U8); “Попробовать на примере” → “Загрузить пример” (U4); “Выберите файл или перетащите сюда” → “Выбрать файл” + “или перетащить в эту область” (U7, actual click and drag/drop actions); “Что войдёт в подписку?” → “О будущей подписке” (U4). The formerly empty result area now says “Загрузите оба файла, проверьте колонки и нажмите «Сравнить прайсы».” This is a genuine empty-state instruction, not a marketing claim.

Pass 2 exact copy replacements:

- “Загрузить пример файлов” → “Загрузить пример” (unslop 11, same action name).
- “в CSV — кодировку UTF-8 или Windows-1251” → “для CSV доступны кодировки UTF-8 и Windows-1251” (unslop 13).
- “Цена — неотрицательное число до 1 трлн рублей и до двух знаков после запятой: например, 1 250,50 ₽ или 1250.50.” → “Введите неотрицательную цену до 1 трлн рублей. Допустимо до двух знаков после запятой: например, 1 250,50 ₽ или 1250.50.” (unslop 13, 29).
- “Pro — следующий этап” → “Будущая подписка Pro”; “Планируемый тариф —” → “Планируемая цена:” (unslop 13, 27).
- “Нажмите, чтобы заменить файл” → “Заменить файл” (U4).
- “Если вместо букв символы — выберите Windows-1251.” → “Для CSV с нечитаемыми буквами выберите Windows-1251.” (unslop 13).
- “Есть строки для проверки: N · исключено артикулов: N” → “Проблемные строки: N”; “Исключено артикулов: N.” moved to the detail paragraph (U6).
- “Полный список — в CSV.” → “Полный список доступен в CSV.” (unslop 13).
- “↓ CSV” → “Скачать CSV”; “↓ Excel” → “Скачать Excel” including the post-download reset (U11, action names).
- “Порядок” → “Сортировка” (unslop 31).
- “Экспортируются все строки с учётом выбранного фильтра и поиска, а не только текущая страница.” → “CSV и Excel включают все найденные строки с учётом фильтра и поиска.” (unslop 28, 29).
- Demo filename “Поставщик · старые цены.csv” → “Старые цены.csv”; “Поставщик · новые цены.csv” → “Новые цены.csv” (U6, changed at the fixture source).
- “Реклама помогает оставаться бесплатными” / “Реклама · РСЯ” → “Реклама РСЯ” (U6, unslop 27).
- “Повторяющийся артикул — все его строки исключены” → “Повторяющийся артикул. Все его строки исключены” (unslop 13, changed at the error-string source).
- Share title “ПрайсЛупа — изменения цен под контролем” → “ПрайсЛупа: сравнение прайс-листов”; share description “Два прайса → понятный отчёт. Excel, CSV, поиск и экспорт. Файлы обрабатываются локально.” → “Сравнение XLSX и CSV по артикулам. Поиск изменений цен и экспорт отчёта. Файлы обрабатываются в браузере.” (U8, unslop 27).

**Kept on purpose.**

- U6's one remaining hit is the first imported row preview (actual SKU, name and price). The values help verify column mapping; separators do not claim a status.
- Real table status labels are conditional on comparison results. They remain, unlike the former static MVP badge and static status dot.
- The counter excludes lone “—” missing-value markers. Those remain for absent old/new prices and undefined percentage from a zero base.
- Visible labels, source constraints, error guidance, export scope, local-processing facts and privacy/advertising consent remain because users need them to make decisions. “Планируемый тариф” identifies a not-yet-available paid product, not a decorative badge.
- Pagination arrows and the dialog close control retain accessible labels. Other decorative arrows and the fake chart were removed in pass 1.

