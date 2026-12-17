# Хранение данных

SQLite хранит всё в одном файле. По умолчанию это `data/chess.db`. Путь можно переопределить переменной `CHESS_DB`. Родительский каталог должен существовать. Схема находится в [data/schema.sql](../data/schema.sql).

```text
openings.id  1 ──── N  lines.opening_id
lines.id     1 ──── N  results.line_id
```

У дебюта может быть несколько вариантов, у варианта — несколько результатов. Поле `id` каждой таблицы служит её целочисленным первичным ключом.

| Таблица | Поля | Содержание |
|---|---|---|
| openings | name, description, created_at | Уникальное название, описание и дата создания. Описание по умолчанию пустое |
| lines | opening_id, name, moves | Ссылка на дебют, название варианта и ходы в UCI |
| results | attempt, line_id, color | Уникальный номер попытки, ссылка на вариант, white или black |
| results | correct_moves, mistakes, hints | Целочисленные счётчики верных ходов, ошибок и подсказок |
| results | duration, created_at | Длительность в секундах и местное время завершения |

Внутри одного дебюта названия вариантов уникальны. Ходы разделены пробелом. Например, `e2e4 e7e5 g1f3` на экране выглядит как `1. e4 e5 2. Nf3`. Для превращения пешки добавляется буква фигуры, например `a7a8q`.

При удалении варианта SQLite удаляет связанные результаты через `ON DELETE CASCADE`. Повторное сохранение результата с тем же номером попытки игнорируется. Агрегаты и статусы вычисляются заново по результатам.

Пример запроса для подсчёта тренировок, включая варианты с нулём попыток

```sql
SELECT openings.name, lines.name, COUNT(results.id) AS attempts
FROM lines
JOIN openings ON openings.id = lines.opening_id
LEFT JOIN results ON results.line_id = lines.id
GROUP BY lines.id
ORDER BY attempts DESC;
```
