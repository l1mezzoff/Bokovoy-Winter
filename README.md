# Боковой • Зимний сезон

Игра про зимний дрифт и сборку машин в гараже посёлка Берёзовка. Собери ВАЗ-2107 по деталям, зарабатывай на заносах и доставках, покупай новые машины и катайся с друзьями.

Текущая версия: **0.54 • Бразильский фонк**. Это прототип.

Радио в машине играет бразильский фонк и качающие биты: тринадцать треков вперемешку. Включи его в меню: «Настройки» → «Радио в машине». Громкость меняет «Звук улицы».

Toyota Supra Mk4 стоит 100 000 ₽ в ноутбуке (N → Авто). Задний привод, 395 л.с. с первой турбиной, заводское антикрыло и сборка из 160 деталей.

N → Гараж открывает улучшение деревянного бокса до студии за 1 000 000 ₽. Цвета стен, пола и подсветки меняются бесплатно. Обе машины и детали сохраняются.

3 • Ценный груз. У гаража нажми J, затем 3. На грузовике проедь все метки по порядку. Стой по 2 секунды на двух постах и на складе. За каждый полный рейс получишь 250 000 ₽. При отказе оплаты нет.

Снежные обочины можно пересекать в обе стороны. В рыхлом снегу кузов наклоняется, а колёса продавливают колею. По следам ехать легче. R возвращает машину на ближайшую дорогу даже из глубины леса. Берегись крупных деревьев.

Чёрный McLaren 720S продаётся за 5 000 000 ₽ у торговца справа от старта лесного кольца (B). Выйди из машины (F), подойди к прилавку и дважды нажми E. В журнале G собери 322 детали. За рулём T поднимает или опускает антикрыло. В салоне (C) нажми на ключ или используй I для запуска двигателя. В гараже через H → Шины можно включить шипы для любой машины. На шипах для дрифта удерживай пробел в повороте.

В лесу появился секретный заказ. У диспетчера его нет. Во время рейса дважды нажми J для отмены.

## Как скачать и запустить

Нужна Windows x64.

1. Нажми зелёную кнопку **Code** вверху этой страницы, затем **Download ZIP**.
2. Распакуй архив целиком.
3. Открой папку `Bokovoy` и запусти `Bokovoy.exe`.

Не вынимай exe из папки: остальные файлы должны лежать рядом с ним.

- **Windows показывает предупреждение.** У exe нет цифровой подписи, поэтому может появиться окно SmartScreen.
- **Игра просит WebView2.** Установи Evergreen Runtime [с сайта Microsoft](https://developer.microsoft.com/microsoft-edge/webview2/).
- **Хочется больше кадров.** Запусти `Bokovoy-Fast.exe`: он снимает ограничение частоты кадров и сильнее нагружает видеокарту. Сохранения у обеих версий общие.

## Основное управление

| Клавиша | Действие |
| --- | --- |
| W A S D | ходьба и езда |
| E | взять или поставить деталь, открыть дверь |
| F | сесть в машину или выйти |
| I | завести или заглушить мотор |
| 1–5, 0, 6 | передачи, нейтраль, задняя |
| M | автомат или механика |
| Пробел | ручник |
| C | камера |
| N | ноутбук: машины и тюнинг |
| G | журнал сборки |
| J | работа: рейсы и доставка |
| O | внешность персонажа |
| H | в гараж, а в гараже — регулировка |
| K | свет машины: фары, салон, днище |
| Esc | меню |

Подробности о сборке, работе, тюнинге и сетевой игре — в файле [Инструкция.txt](Bokovoy/Инструкция.txt).

## Игра с друзьями

До восьми машин в одной комнате, у всех должна быть одинаковая версия. Один игрок открывает в меню «Друзья» и создаёт комнату, остальные вводят её код. Давай код только знакомым: при соединении участникам может быть виден твой IP-адрес.

## Что где лежит

- `Bokovoy/` — сама игра
  - `game.js` — код игры
  - `drive.js` — езда: шины, мотор, привод и помощь в заносе
  - `impact.js` — удары, вес заноса для очков и движение чужих машин
  - `air.js` — свет, туман, фары и фонари
  - `weather.js` — погода по московским часам
  - `village.js` — посёлок и приметные места на кольце
  - `sound.js` — звуки мотора, снега и улицы
  - `post.js` — последний шаг кадра
  - `index.html` — экран и оформление
  - `menu.js`, `menu.css` — меню, звуки интерфейса и ночной гараж за ним
  - `hud.js`, `hud.css` — экран езды
  - `panels.css` — общие щиты, кнопки и поля; `notebook.css`, `journal.css`, `work.css` — ноутбук, журнал сборки, диспетчер и гардероб
  - `russo-*.woff2`, `dela-jp.woff2` — шрифты меню, их лицензия в `FONTS-LICENSE.txt`
  - `iris-data.js` — модель Silvia S13
  - `porsche-data.js` — модель Porsche 911, её лицензия в `PORSCHE-LICENSE.txt`
  - `sedans-data.js` — модели Mark II, Chaser, ВАЗ-2107 и Supra, их авторы и лицензия в `CARS-LICENSE.txt`
  - `taiga.png`, `bough.png` — деревья и ветки
  - `radio-*.ogg` — музыка радио, авторы и лицензии в `MUSIC-LICENSE.txt`
  - остальные `.js` и `.dll` — готовые библиотеки, их не меняем
- `launcher/` — исходник запускалки `Bokovoy.exe`, она открывает окно с игрой
  - `Bokovoy.cs` — код на C#
  - `build.bat` — собирает `Bokovoy.exe` и `Bokovoy-Fast.exe`; нужен, только если менялся `Bokovoy.cs`
- `source/cars/` — исходные модели Mark II, Chaser, ВАЗ-2107 и Supra
- `tools/pack-sedans.mjs` — собирает из них `sedans-data.js`; нужен Node.js и только если менялись модели
- `tools/pack-music.mjs` — готовит треки радио из исходных mp3; нужны Node.js и ffmpeg
- `tools/check-drive.mjs`, `tools/check-impact.mjs` — проверки езды, ударов и сети в числах; запускай после правок `drive.js`, `impact.js` и `game.js`, нужен Node.js
- `docs/` — исследования и планы: что улучшить в физике и картинке
- `КАК-ОБНОВЛЯТЬ.md` — как выложить новую версию

## Использованные материалы

- [three.js](https://threejs.org/), [PeerJS](https://peerjs.com/) и Microsoft WebView2. Тексты лицензий лежат в папке `Bokovoy`.
- Кузов и колёса Porsche 911 — [модель «(FREE) Porsche 911 Carrera 4S»](https://sketchfab.com/3d-models/free-porsche-911-carrera-4s-d01b254483794de3819786d93e0e1ebf) автора [Karol Miklas](https://sketchfab.com/karolmiklas), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Сетка упрощена и разделена на панели. Файл `porsche-data.js` распространяется по той же лицензии, список изменений — в [PORSCHE-LICENSE.txt](Bokovoy/PORSCHE-LICENSE.txt).
- Музыка радио — [Alex-Productions](https://freemusicarchive.org/music/alex-productions/), [Artur Aravidi](https://freemusicarchive.org/music/artur-aravidi/) и [RSNCE](https://freemusicarchive.org/music/rsnce/), [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/), только для некоммерческого использования; [DJ Plasmastick](https://freemusicarchive.org/music/dj-plasmastick/), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/); [BudgetPixel AI](https://budgetpixel.com/background-music/funky-brazilian-phonk-54fb718d), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); [HoliznaCC0](https://freemusicarchive.org/music/holiznacc0/phonk-aura-farming/) и [Play House](https://freemusicarchive.org/music/play-house/single/phonk-time/), CC0. Громкость выровнена, тишина по краям убрана. Список треков со ссылками — в [MUSIC-LICENSE.txt](Bokovoy/MUSIC-LICENSE.txt).
- Шрифты меню — [Russo One](https://fonts.google.com/specimen/Russo+One) автора Jovanny Lemonad и [Dela Gothic One](https://github.com/syakuzen/DelaGothic) авторов The Dela Gothic Project, [SIL OFL 1.1](https://openfontlicense.org). Тексты лицензий — в [FONTS-LICENSE.txt](Bokovoy/FONTS-LICENSE.txt).
- Кузова, салоны и колёса четырёх машин, все по лицензии [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Модели разделены на панели и доработаны для игры, список изменений — в [CARS-LICENSE.txt](Bokovoy/CARS-LICENSE.txt).
  - Mark II — [«Toyota Mark II Jzx100»](https://sketchfab.com/3d-models/toyota-mark-ii-jzx100-383483429d0e43378b7e049804b08fc4) автора own.guest
  - Chaser — [«Toyota Chaser»](https://sketchfab.com/3d-models/toyota-chaser-7e856b85c32a40bea7a88b5852ded4a9) автора Blue3D
  - ВАЗ-2107 — [«Vaz 2107»](https://sketchfab.com/3d-models/vaz-2107-4315e4d4f2aa48a7afe22ae759931f23) автора mamont nikita (tnikita)
  - Supra Mk4 — [«Toyota Supra»](https://sketchfab.com/3d-models/toyota-supra-841a4ba03252425ba8281f88a20ef6ce) автора Ilya (delovoy_ilyxa), салон взят от Mark II
