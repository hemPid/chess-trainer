import os
import tempfile
import unittest
from pathlib import Path

# Приложение создаёт базу при импорте. Личная база в тестах не используется.
folder = tempfile.TemporaryDirectory()
os.environ["CHESS_DB"] = str(Path(folder.name) / "test.db")
from app import app, db, library, stats


class ChessTest(unittest.TestCase):
    def setUp(self):
        self.client = app.test_client()
        db.execute("DELETE FROM results")

    def save(self, variants, line_id=None):
        return self.client.post("/api/save", json={"variants": variants, "id": line_id})

    def result(self, actions, line_id=1, color="white", attempt="test", duration=10):
        return self.client.post("/api/result/" + str(line_id), json={
            "color": color, "duration": duration, "attempt": attempt, "actions": actions
        })

    def test_pages(self):
        for url in ["/", "/editor", "/editor/1", "/openings", "/statistics", "/training/1"]:
            self.assertEqual(self.client.get(url).status_code, 200)
        self.assertEqual(self.client.get("/training/99999").status_code, 404)

    def test_all_examples_both_colors(self):
        for opening in library.get_all():
            for line in opening["lines"]:
                moves = line["moves"].split()
                for start, color in enumerate(["white", "black"]):
                    attempt = str(line["id"]) + color
                    response = self.result(moves[start::2], line["id"], color, attempt)
                    self.assertEqual(response.status_code, 200)
        self.assertEqual(len(stats.history()), 24)
        for result in stats.history():
            self.assertEqual(result["mistakes"], 0)
            self.assertEqual(result["hints"], 0)

    def test_retry_and_hints(self):
        moves = library.get_line(1)["moves"].split()
        actions = ["d2d4", "hint", "hint"] + moves[::2]
        self.assertEqual(self.result(actions).status_code, 200)
        row = stats.history()[0]
        self.assertEqual(row["correct_moves"], 8)
        self.assertEqual(row["mistakes"], 1)
        self.assertEqual(row["hints"], 2)

    def test_incomplete_and_illegal_moves(self):
        moves = library.get_line(1)["moves"].split()[::2]
        for actions in [[], ["e2e4"], ["e2e5"] + moves, ["0000"] + moves, moves + ["hint"]]:
            self.assertEqual(self.result(actions).status_code, 400)
        self.assertEqual(stats.history(), [])

    def test_repeat_submission(self):
        actions = library.get_line(1)["moves"].split()[::2]
        self.result(actions)
        self.result(actions)
        self.assertEqual(len(stats.history()), 1)

    def test_import_edit_delete(self):
        body = {"pgn": '[Opening "Проба"]\n[Variation "Раз"]\n\n1. d4 d5 2. c4 *'}
        games = self.client.post("/api/pgn-games", json=body).json
        self.assertEqual(self.save(games).json, {"count": 1})
        line = library.get_all()[-1]["lines"][0]
        self.assertEqual(line["moves"], "d2d4 d7d5 c2c4")
        self.assertEqual(self.result(["d7d5"], line["id"], "black").status_code, 200)
        self.assertEqual(self.result(["d2d4", "c2c4"], line["id"], attempt="2").status_code, 200)
        games[0].update(moves="e2e4 c7c5", name="Два")
        self.assertEqual(self.save(games, line["id"]).status_code, 200)
        self.assertEqual(library.get_line(line["id"])["name"], "Два")
        self.client.post("/api/delete/" + str(line["id"]), json={})
        self.assertIsNone(library.get_line(line["id"]))
        self.assertEqual(len(library.get_all()), 6)
        self.assertEqual(stats.history(), [])

    def test_import_rolls_back(self):
        good = {"opening": "Проба", "name": "Раз", "moves": "d2d4 d7d5"}
        bad = dict(good, name="Два", moves="d2d4 e7e2")
        self.assertEqual(self.save([good, bad]).status_code, 400)
        self.assertEqual(self.save([good, good]).status_code, 409)
        self.assertEqual(len(library.get_all()), 6)

    def test_pgn_main_lines(self):
        text = '\ufeff[Event "Кубок"]\n\n1. d4 d5 *\n\n[Event "Кубок"]\n\n1. e4 e5 (1... c5) *'
        games = self.client.post("/api/pgn-games", json={"pgn": text}).json
        self.assertEqual([g["name"] for g in games], ["Кубок", "Кубок"])
        self.assertEqual(games[1]["moves"], "e2e4 e7e5")

    def test_invalid_input(self):
        for variants in [[], None, [None], [{}], [{"moves": "a2a3"}]]:
            self.assertEqual(self.save(variants).status_code, 400)
        self.assertEqual(self.result([], color="red").status_code, 400)
        self.assertEqual(self.result([], duration=-1).status_code, 400)
        self.assertEqual(self.result([], attempt="").status_code, 400)
        self.assertEqual(self.client.post("/api/pgn-games", json={"pgn": ""}).status_code, 400)
