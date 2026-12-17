import sqlite3
from contextlib import closing
from pathlib import Path


class Database:
    def __init__(self, path):
        self.path = path

    def connect(self):
        db = sqlite3.connect(self.path)
        db.row_factory = sqlite3.Row
        db.execute("PRAGMA foreign_keys = ON")
        # При выходе из блока with соединение автоматически закроется.
        return closing(db)

    def create_tables(self):
        schema = Path(__file__).parent / "data" / "schema.sql"
        with self.connect() as db:
            db.executescript(schema.read_text(encoding="utf-8"))

    def fetch_all(self, sql, params=()):
        with self.connect() as db:
            rows = db.execute(sql, params).fetchall()
            return [dict(row) for row in rows]

    def execute(self, sql, params=()):
        with self.connect() as db:
            db.execute(sql, params)
            db.commit()
