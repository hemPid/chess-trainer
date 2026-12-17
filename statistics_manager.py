class Statistics:
    def __init__(self, db):
        self.db = db

    def history(self):
        return self.db.fetch_all("""
            SELECT line_id, color, correct_moves, mistakes, hints, duration, created_at
            FROM results ORDER BY id DESC
        """)

    def save(self, line_id, game, attempt, duration):
        # Повторная отправка той же попытки не создаёт второй результат.
        self.db.execute("""
            INSERT OR IGNORE INTO results
            (attempt, line_id, color, correct_moves, mistakes, hints, duration)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        """, (attempt, line_id, game.color, game.correct, game.mistakes, game.hints, duration))
