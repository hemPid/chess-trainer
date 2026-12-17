import io

import chess
import chess.pgn


class Opening:
    def __init__(self, db):
        self.db = db

    def get_all(self):
        openings = self.db.fetch_all("SELECT id, name FROM openings ORDER BY id")
        lines = self.db.fetch_all("SELECT * FROM lines ORDER BY id")
        for opening in openings:
            opening["lines"] = [line for line in lines if line["opening_id"] == opening["id"]]
        return openings

    def get_line(self, line_id):
        rows = self.db.fetch_all("""
            SELECT lines.*, openings.name AS opening
            FROM lines JOIN openings ON openings.id = lines.opening_id
            WHERE lines.id = ?
        """, (line_id,))
        if rows:
            return rows[0]

    def read_games(self, text):
        source = io.StringIO(text.lstrip("\ufeff").strip())
        games = []
        while True:
            game = chess.pgn.read_game(source)
            if game is None:
                break
            headers = game.headers
            board = game.board()
            games.append({
                "opening": headers.get("Opening", ""),
                "name": headers.get("Variation") or headers.get("Event", ""),
                "white": headers.get("White"), "black": headers.get("Black"),
                "moves": " ".join(move.uci() for move in game.mainline_moves()),
                "invalid": bool(game.errors) or board.fen() != chess.STARTING_FEN or board.chess960
            })
        if not games:
            raise ValueError("В PGN нет партий.")
        return games

    def validate(self, item):
        if not isinstance(item, dict):
            raise ValueError("Проверьте данные варианта.")
        for field in ("opening", "name", "moves"):
            if not isinstance(item.get(field), str):
                raise ValueError("Проверьте названия и ходы.")
        title = item["opening"].strip()
        name = item["name"].strip()
        moves = item["moves"].split()
        if not 1 <= len(title) <= 80 or not 1 <= len(name) <= 80:
            raise ValueError("Укажите оба названия длиной до 80 символов.")
        if not 2 <= len(moves) <= 120:
            raise ValueError("Нужно от 2 до 120 полуходов, включая ответ чёрных.")

        board = chess.Board()
        for move in moves:
            if not board.push_uci(move):
                raise ValueError("Нельзя пропускать ход.")
        return title, name, " ".join(moves)

    def save(self, variants, line_id=None):
        # Конструктор передаёт один вариант, импорт может передать несколько.
        with self.db.connect() as db:
            for item in variants:
                title, name, moves = self.validate(item)
                db.execute("INSERT OR IGNORE INTO openings(name) VALUES (?)", (title,))
                row = db.execute("SELECT id FROM openings WHERE name = ?", (title,)).fetchone()
                if line_id is None:
                    db.execute("INSERT INTO lines(opening_id, name, moves) VALUES (?, ?, ?)",
                               (row["id"], name, moves))
                else:
                    db.execute("UPDATE lines SET opening_id = ?, name = ?, moves = ? WHERE id = ?",
                               (row["id"], name, moves, line_id))
            db.execute("DELETE FROM openings WHERE id NOT IN (SELECT opening_id FROM lines)")
            db.commit()  # Только когда проверены все партии.

    def delete(self, line_id):
        with self.db.connect() as db:
            db.execute("DELETE FROM lines WHERE id = ?", (line_id,))
            db.execute("DELETE FROM openings WHERE id NOT IN (SELECT opening_id FROM lines)")
            db.commit()
