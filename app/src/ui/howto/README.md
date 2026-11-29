# Рисунки «Как делать»

Рисунки упражнений для экрана «Как делать» (`app/src/ui/howto.ts`, какие у какого упражнения — `app/src/core/howto.ts`). Автор рисунков — Greg Priday, проект Everkinetic (everkinetic.com). В каждой паре `-1` — начальное положение (растяжение), `-2` — конечное (сокращение). Где рисунок показывает похожее упражнение, на экране под ним подпись, что на нём.

## Лицензия

- Рисунки из репозитория [everkinetic/data](https://github.com/everkinetic/data) — [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.ru).
- Рисунки Everkinetic с Викисклада и из открытого дневника [wger](https://wger.de) — [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/deed.ru).

На экране «Как делать» под рисунками — «Рисунки: Everkinetic» и ссылка на лицензию этой пары (`cc3` в `core/howto.ts` — 3.0). Эти файлы распространяются на тех же условиях.

## Что изменено

Убран белый фон, цвет линий заменён на `currentColor` (рисунок берёт цвет темы, в тёмной теме он светлый), у `<svg>` убраны `width` и `height`, координаты округлены. Рисунки из wger — картинки PNG: они обведены в SVG (potrace, порог 50%), линии те же. Сам рисунок не менялся.

## Откуда каждый файл

Из репозитория everkinetic/data (коммит `446bb9a`):

| Файлы | Исходные файлы |
|---|---|
| `abduction-1.svg`, `abduction-2.svg` | `dist/svg/0156-relaxation.svg`, `dist/svg/0156-tension.svg` |
| `abs-1.svg`, `abs-2.svg` | `dist/svg/0291-relaxation.svg`, `dist/svg/0291-tension.svg` |
| `back_ext-1.svg`, `back_ext-2.svg` | `dist/svg/0103-relaxation.svg`, `dist/svg/0103-tension.svg` |
| `barbell_curl-1.svg`, `barbell_curl-2.svg` | `dist/svg/0211-relaxation.svg`, `dist/svg/0211-tension.svg` |
| `bench-1.svg`, `bench-2.svg` | `dist/svg/0042-relaxation.svg`, `dist/svg/0042-tension.svg` |
| `bulgarian-1.svg`, `bulgarian-2.svg` | `dist/svg/0132-relaxation.svg`, `dist/svg/0132-tension.svg` |
| `cable_crunch-1.svg`, `cable_crunch-2.svg` | `dist/svg/0288-relaxation.svg`, `dist/svg/0288-tension.svg` |
| `cable_curl-1.svg`, `cable_curl-2.svg` | `dist/svg/0212-relaxation.svg`, `dist/svg/0212-tension.svg` |
| `cable_fly-1.svg`, `cable_fly-2.svg` | `dist/svg/0048-relaxation.svg`, `dist/svg/0048-tension.svg` |
| `cable_fly_low-1.svg`, `cable_fly_low-2.svg` | `dist/svg/0060-relaxation.svg`, `dist/svg/0060-tension.svg` |
| `cable_kickback-1.svg`, `cable_kickback-2.svg` | `dist/svg/0112-relaxation.svg`, `dist/svg/0112-tension.svg` |
| `cable_lat_raise-1.svg`, `cable_lat_raise-2.svg` | `dist/svg/0017-relaxation.svg`, `dist/svg/0017-tension.svg` |
| `calf_seated-1.svg`, `calf_seated-2.svg` | `dist/svg/0279-relaxation.svg`, `dist/svg/0279-tension.svg` |
| `calf_standing-1.svg`, `calf_standing-2.svg` | `dist/svg/0282-relaxation.svg`, `dist/svg/0282-tension.svg` |
| `chest_press-1.svg`, `chest_press-2.svg` | `dist/svg/0066-relaxation.svg`, `dist/svg/0066-tension.svg` |
| `close_grip_bench-1.svg`, `close_grip_bench-2.svg` | `dist/svg/0049-relaxation.svg`, `dist/svg/0049-tension.svg` |
| `db_bench-1.svg`, `db_bench-2.svg` | `dist/svg/0055-relaxation.svg`, `dist/svg/0055-tension.svg` |
| `db_curl-1.svg`, `db_curl-2.svg` | `dist/svg/0224-relaxation.svg`, `dist/svg/0224-tension.svg` |
| `db_fly-1.svg`, `db_fly-2.svg` | `dist/svg/0056-relaxation.svg`, `dist/svg/0056-tension.svg` |
| `db_rdl-1.svg`, `db_rdl-2.svg` | `dist/svg/0107-relaxation.svg`, `dist/svg/0107-tension.svg` |
| `db_row-1.svg`, `db_row-2.svg` | `dist/svg/0024-relaxation.svg`, `dist/svg/0024-tension.svg` |
| `deadlift-1.svg`, `deadlift-2.svg` | `dist/svg/0099-relaxation.svg`, `dist/svg/0099-tension.svg` |
| `hack_squat-1.svg`, `hack_squat-2.svg` | `dist/svg/0123-relaxation.svg`, `dist/svg/0123-tension.svg` |
| `hammer-1.svg`, `hammer-2.svg` | `dist/svg/0227-relaxation.svg`, `dist/svg/0227-tension.svg` |
| `incline_bench-1.svg`, `incline_bench-2.svg` | `dist/svg/0043-relaxation.svg`, `dist/svg/0043-tension.svg` |
| `incline_curl-1.svg`, `incline_curl-2.svg` | `dist/svg/0214-relaxation.svg`, `dist/svg/0214-tension.svg` |
| `incline_db-1.svg`, `incline_db-2.svg` | `dist/svg/0061-relaxation.svg`, `dist/svg/0061-tension.svg` |
| `lat_raise-1.svg`, `lat_raise-2.svg` | `dist/svg/0018-relaxation.svg`, `dist/svg/0018-tension.svg` |
| `leg_curl_lying-1.svg`, `leg_curl_lying-2.svg` | `dist/svg/0117-relaxation.svg`, `dist/svg/0117-tension.svg` |
| `leg_curl_seated-1.svg`, `leg_curl_seated-2.svg` | `dist/svg/0119-relaxation.svg`, `dist/svg/0119-tension.svg` |
| `leg_ext-1.svg`, `leg_ext-2.svg` | `dist/svg/0142-relaxation.svg`, `dist/svg/0142-tension.svg` |
| `leg_press-1.svg`, `leg_press-2.svg` | `dist/svg/0127-relaxation.svg`, `dist/svg/0127-tension.svg` |
| `lunge-1.svg`, `lunge-2.svg` | `dist/svg/0115-tension.svg`, `dist/svg/0115-relaxation.svg` (наоборот: первым — растяжение) |
| `ohp-1.svg`, `ohp-2.svg` | `dist/svg/0004-relaxation.svg`, `dist/svg/0004-tension.svg` |
| `preacher_curl-1.svg`, `preacher_curl-2.svg` | `dist/svg/0239-relaxation.svg`, `dist/svg/0239-tension.svg` |
| `pulldown_neutral-1.svg`, `pulldown_neutral-2.svg` | `dist/svg/0096-relaxation.svg`, `dist/svg/0096-tension.svg` |
| `pullover_cable-1.svg`, `pullover_cable-2.svg` | `dist/svg/0092-relaxation.svg`, `dist/svg/0092-tension.svg` |
| `pullover_db-1.svg`, `pullover_db-2.svg` | `dist/svg/0079-relaxation.svg`, `dist/svg/0079-tension.svg` |
| `pullup-1.svg`, `pullup-2.svg` | `dist/svg/0087-relaxation.svg`, `dist/svg/0087-tension.svg` |
| `rdl-1.svg`, `rdl-2.svg` | `dist/svg/0118-relaxation.svg`, `dist/svg/0118-tension.svg` |
| `rear_delt_db-1.svg`, `rear_delt_db-2.svg` | `dist/svg/0032-relaxation.svg`, `dist/svg/0032-tension.svg` |
| `seated_row-1.svg`, `seated_row-2.svg` | `dist/svg/0025-relaxation.svg`, `dist/svg/0025-tension.svg` |
| `shrug-1.svg`, `shrug-2.svg` | `dist/svg/0005-relaxation.svg`, `dist/svg/0005-tension.svg` |
| `skullcrusher-1.svg`, `skullcrusher-2.svg` | `dist/svg/0183-relaxation.svg`, `dist/svg/0183-tension.svg` |
| `smith_incline-1.svg`, `smith_incline-2.svg` | `dist/svg/0081-relaxation.svg`, `dist/svg/0081-tension.svg` |
| `smith_squat-1.svg`, `smith_squat-2.svg` | `dist/svg/0124-relaxation.svg`, `dist/svg/0124-tension.svg` |
| `squat-1.svg`, `squat-2.svg` | `dist/svg/0122-relaxation.svg`, `dist/svg/0122-tension.svg` |
| `step_up-1.svg`, `step_up-2.svg` | `dist/svg/0137-tension.svg`, `dist/svg/0137-relaxation.svg` (наоборот: первым — растяжение) |
| `tbar_row-1.svg`, `tbar_row-2.svg` | `dist/svg/0029-relaxation.svg`, `dist/svg/0029-tension.svg` |
| `tri_overhead-1.svg`, `tri_overhead-2.svg` | `dist/svg/0177-relaxation.svg`, `dist/svg/0177-tension.svg` |
| `tri_overhead_db-1.svg`, `tri_overhead_db-2.svg` | `dist/svg/0198-relaxation.svg`, `dist/svg/0198-tension.svg` |
| `tri_pushdown-1.svg`, `tri_pushdown-2.svg` | `dist/svg/0206-relaxation.svg`, `dist/svg/0206-tension.svg` |

С Викисклада и из wger (автор — Everkinetic):

| Файлы | Исходные файлы |
|---|---|
| `barbell_row-1.svg`, `barbell_row-2.svg` | wger, упражнение «Bent Over Rowing»: [Barbell-rear-delt-row-1.png](https://wger.de/media/exercise-images/109/Barbell-rear-delt-row-1.png), [Barbell-rear-delt-row-2.png](https://wger.de/media/exercise-images/109/Barbell-rear-delt-row-2.png) — автор Everkinetic, обведено в SVG |
| `db_ohp-1.svg`, `db_ohp-2.svg` | [Dumbbell shoulder press 1.svg](https://commons.wikimedia.org/wiki/File:Dumbbell_shoulder_press_1.svg), [Dumbbell shoulder press 2.svg](https://commons.wikimedia.org/wiki/File:Dumbbell_shoulder_press_2.svg) |
| `lat_pulldown-1.svg`, `lat_pulldown-2.svg` | [Wide grip lat pull down 1.svg](https://commons.wikimedia.org/wiki/File:Wide_grip_lat_pull_down_1.svg), [Wide grip lat pull down 2.svg](https://commons.wikimedia.org/wiki/File:Wide_grip_lat_pull_down_2.svg) |
| `pec_fly-1.svg`, `pec_fly-2.svg` | [Butterfly machine 1.svg](https://commons.wikimedia.org/wiki/File:Butterfly_machine_1.svg), [Butterfly machine 2.svg](https://commons.wikimedia.org/wiki/File:Butterfly_machine_2.svg) |
| `shoulder_press_machine-1.svg`, `shoulder_press_machine-2.svg` | `-1` — [Seated shoulder press machine 1.svg](https://commons.wikimedia.org/wiki/File:Seated_shoulder_press_machine_1.svg); `-2` — wger, упражнение «Shoulder Press, on Machine»: [Shoulder-press-machine-1.png](https://wger.de/media/exercise-images/53/Shoulder-press-machine-1.png) (в wger автором указан wger.de; это тот же рисунок Everkinetic, что на Викискладе), обведено в SVG |
