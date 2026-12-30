# Боковой • Зимний сезон

Игра про зимний дрифт и сборку машин в гараже посёлка Берёзовка. Собери Trueno AE86 по деталям, зарабатывай на заносах и доставках, покупай новые машины и катайся с друзьями.

Текущая версия: **0.41 • Указатель**. Это прототип.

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
  - `index.html` — экран и оформление
  - `menu.js`, `menu.css` — меню, звуки интерфейса и ночной гараж за ним
  - `hud.js`, `hud.css` — экран езды
  - `russo-*.woff2`, `dela-jp.woff2` — шрифты меню, их лицензия в `FONTS-LICENSE.txt`
  - `iris-data.js` — модель Silvia S13
  - `porsche-data.js` — модель Porsche 911, её лицензия в `PORSCHE-LICENSE.txt`
  - `taiga.png`, `bough.png` — деревья и ветки
  - остальные `.js` и `.dll` — готовые библиотеки, их не меняем
- `launcher/` — исходник запускалки `Bokovoy.exe`, она открывает окно с игрой
  - `Bokovoy.cs` — код на C#
  - `build.bat` — собирает `Bokovoy.exe` и `Bokovoy-Fast.exe`; нужен, только если менялся `Bokovoy.cs`
- `КАК-ОБНОВЛЯТЬ.md` — как выложить новую версию

## Использованные материалы

- [three.js](https://threejs.org/), [PeerJS](https://peerjs.com/) и Microsoft WebView2. Тексты лицензий лежат в папке `Bokovoy`.
- Кузов и колёса Porsche 911 — [модель «(FREE) Porsche 911 Carrera 4S»](https://sketchfab.com/3d-models/free-porsche-911-carrera-4s-d01b254483794de3819786d93e0e1ebf) автора [Karol Miklas](https://sketchfab.com/karolmiklas), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Сетка упрощена и разделена на панели. Файл `porsche-data.js` распространяется по той же лицензии, список изменений — в [PORSCHE-LICENSE.txt](Bokovoy/PORSCHE-LICENSE.txt).
- Шрифты меню — [Russo One](https://fonts.google.com/specimen/Russo+One) автора Jovanny Lemonad и [Dela Gothic One](https://github.com/syakuzen/DelaGothic) авторов The Dela Gothic Project, [SIL OFL 1.1](https://openfontlicense.org). Тексты лицензий — в [FONTS-LICENSE.txt](Bokovoy/FONTS-LICENSE.txt).
- Визуальный ориентир для кузова Mark II — [модель «Mark 2»](https://sketchfab.com/3d-models/mark-2-9787ff877ca346dcae8386b3836906ea) автора Blender modeler, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Геометрия в игре создана вручную, сетка и текстуры автора не использованы.
