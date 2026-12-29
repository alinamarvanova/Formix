# Prototype Instructions

Run the local server yourself and open the preview in the browser available to this environment. Do not give the user server-start instructions when you can run it.

Before making substantial visual changes, use the Product Design plugin's `get-context` skill when the visual source is unclear or no longer matches the current goal. When the user gives durable prototype-specific design feedback, preferences, or decisions, record them in `AGENTS.md`.

When implementing from a selected generated mock, treat that image as the source of truth for layout, component anatomy, density, spacing, color, typography, visible content, and hierarchy.

Build app UI in `src/`. Keep `.openai/hosting.json`, `worker/index.js`, `scripts/prepare-sites-build.mjs`, and `tests/sites-worker.test.mjs` intact so the same local prototype can be handed to Sites. Before a Sites handoff, run `npm run build` and `npm run test:sites`; the build must leave `dist/client/index.html`, `dist/server/index.js`, and `dist/.openai/hosting.json`.

Для рабочего экрана FORMIX используйте макет и UI-кит от 29 декабря. Фон розовый, холст жёлтый, очередь голубая, голоса оранжевые, пианино фиолетовое. Нижний транспорт закреплён. Карточка выбора получает розовый контур. Четыре параметра голоса открываются поверх интерфейса в цвете фигуры. Графика карточек находится в src/assets/kit. Заголовки разделов и окон набираются текстом в RT Obligat, остальной интерфейс — PP Neue Montreal Mono Medium. Оба шрифта встраиваются в автономный HTML. Справа на каждой карточке голоса кнопка настроек использует кисть из src/assets/kit/button.svg. Верхний ряд выше панели голосов и показывает три плашки фигур одновременно. Кисть открывает редактор одного периода и параметры голоса. Цветной спектр расположен под названием голоса. Длительность перехода выбирается внутри меню сцен.

Фигуры на холсте, кнопках и карточках используют SVG из `src/assets/kit`. Все четыре иконки занимают поле 118 × 118, рисунок волны размером 75 × 75 центрирован внутри него.

Для базовых голосов используйте мягкие аркадные тембры. Круг звучит округло, квадрат напоминает короткий деревянный щипок, волна держит воздушную ноту, звезда даёт короткий звон.

Спектр на плашке голоса виден только при наличии сигнала. В тишине область под названием прозрачна.

В заголовке панели фигур только название. Отступ под последней плашкой равен зазору от заголовка до первой плашки. Три плашки задают высоту общего ряда панелей «фигуры» и «холст». Каждая плашка в этой панели показывает количество фигур своего вида в текущей сцене в формате N/100. Под пианино на голубой панели находятся три общих регулятора — нижняя октава, пульс и пространство. Их положения сохраняются в сценах.

Новая волна появляется только после рисования на холсте. Штрих определяет контур, а высота звука остаётся постоянной. На нарисованной линии нет движущегося маркера.

Дорожка автоматизации выровнена по 16 столбцам Piano Roll. Для каждой общей крутилки сцена хранит свой рисунок и состояние воспроизведения дорожки.
