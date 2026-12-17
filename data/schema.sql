CREATE TABLE IF NOT EXISTS openings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE NOT NULL,
    description TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now', 'localtime'))
);

CREATE TABLE IF NOT EXISTS lines (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    opening_id INTEGER NOT NULL REFERENCES openings(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    moves TEXT NOT NULL,
    UNIQUE (opening_id, name)
);

CREATE TABLE IF NOT EXISTS results (
    id INTEGER PRIMARY KEY,
    attempt TEXT UNIQUE NOT NULL,
    line_id INTEGER NOT NULL REFERENCES lines(id) ON DELETE CASCADE,
    color TEXT NOT NULL,
    correct_moves INTEGER NOT NULL,
    mistakes INTEGER NOT NULL,
    hints INTEGER NOT NULL,
    duration INTEGER NOT NULL,
    created_at TEXT DEFAULT (datetime('now', 'localtime'))
);
