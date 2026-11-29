# Рисунки «Как делать»

Рисунки упражнений для экрана «Как делать» (`app/src/ui/howto.ts`, данные — `app/src/core/howto.ts`). Автор рисунков — Greg Priday, проект Everkinetic (everkinetic.com). В каждой паре `-1` — начальное положение (растяжение), `-2` — конечное (сокращение).

## Лицензия

Рисунки распространяются на тех же условиях, что и исходные: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.ru) — рисунки из репозитория [everkinetic/data](https://github.com/everkinetic/data).
На экране «Как делать» под рисунками — подпись «Рисунки: Everkinetic» и ссылка на лицензию.

## Что изменено

Убран белый фон, цвет линий заменён на `currentColor` (рисунок берёт цвет темы, в тёмной теме он светлый), у `<svg>` убраны `width` и `height`, координаты округлены до одного знака после запятой. Сам рисунок не менялся.

## Откуда каждый файл

Из репозитория everkinetic/data (коммит `446bb9a`):

| Файлы | Исходные файлы |
|---|---|
| `barbell_curl-1.svg`, `barbell_curl-2.svg` | `dist/svg/0211-relaxation.svg`, `dist/svg/0211-tension.svg` |
| `bench-1.svg`, `bench-2.svg` | `dist/svg/0042-relaxation.svg`, `dist/svg/0042-tension.svg` |
| `incline_db-1.svg`, `incline_db-2.svg` | `dist/svg/0061-relaxation.svg`, `dist/svg/0061-tension.svg` |
| `lat_raise-1.svg`, `lat_raise-2.svg` | `dist/svg/0018-relaxation.svg`, `dist/svg/0018-tension.svg` |
| `leg_ext-1.svg`, `leg_ext-2.svg` | `dist/svg/0142-relaxation.svg`, `dist/svg/0142-tension.svg` |
| `leg_press-1.svg`, `leg_press-2.svg` | `dist/svg/0127-relaxation.svg`, `dist/svg/0127-tension.svg` |
| `pulldown_neutral-1.svg`, `pulldown_neutral-2.svg` | `dist/svg/0096-relaxation.svg`, `dist/svg/0096-tension.svg` |
| `row_machine-1.svg`, `row_machine-2.svg` | `dist/svg/0025-relaxation.svg`, `dist/svg/0025-tension.svg` |
| `squat-1.svg`, `squat-2.svg` | `dist/svg/0122-relaxation.svg`, `dist/svg/0122-tension.svg` |
| `tbar_row-1.svg`, `tbar_row-2.svg` | `dist/svg/0029-relaxation.svg`, `dist/svg/0029-tension.svg` |
