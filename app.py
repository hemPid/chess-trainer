import os
import sqlite3
from datetime import date
from pathlib import Path

import chess
from flask import Flask, abort, render_template, request

from database import Database
from opening import Opening
from statistics_manager import Statistics
from training import Training

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 1024 * 1024

data = Path(app.root_path) / "data"
path = Path(os.environ.get("CHESS_DB", data / "chess.db"))
db = Database(path)
library = Opening(db)
stats = Statistics(db)

first_run = not path.exists()
db.create_tables()
if first_run:
    examples = (data / "examples.pgn").read_text(encoding="utf-8")
    library.save(library.read_games(examples))


def find_line(line_id):
    line = library.get_line(line_id)
    if line is None:
        abort(404)
    return line


# Главная, библиотека и статистика используют одни и те же данные.
@app.get("/", defaults={"page": "index"})
@app.get("/openings", defaults={"page": "openings"})
@app.get("/statistics", defaults={"page": "statistics"})
def overview(page):
    return render_template(page + ".html", openings=library.get_all(),
                           results=stats.history(), today=str(date.today()))


@app.get("/editor")
@app.get("/editor/<int:line_id>")
def editor(line_id=None):
    line = find_line(line_id) if line_id is not None else None
    names = db.fetch_all("SELECT name FROM openings ORDER BY id")
    return render_template("editor.html", line=line, openings=names)


@app.get("/training/<int:line_id>")
def training(line_id):
    return render_template("training.html", line=find_line(line_id))


def read_form():
    form = request.get_json()
    if not isinstance(form, dict):
        abort(400)
    return form


@app.post("/api/pgn-games")
def pgn_games():
    text = read_form().get("pgn")
    if not isinstance(text, str):
        abort(400)
    return library.read_games(text)


@app.post("/api/save")
def save():
    form = read_form()
    line_id = form.get("id")
    variants = form.get("variants")
    if not isinstance(variants, list) or not variants:
        abort(400)
    if line_id is not None:
        if type(line_id) != int or len(variants) != 1:
            abort(400)
        find_line(line_id)
    library.save(variants, line_id)
    return {"count": len(variants)}


@app.post("/api/delete/<int:line_id>")
def delete(line_id):
    read_form()
    library.delete(line_id)
    return {"ok": True}


@app.post("/api/result/<int:line_id>")
def result(line_id):
    line = find_line(line_id)
    form = read_form()
    color = form.get("color")
    duration = form.get("duration")
    attempt = form.get("attempt")
    actions = form.get("actions")
    if color not in ("white", "black") or not isinstance(actions, list):
        abort(400)
    if type(duration) != int or not 0 <= duration < 2**31:
        abort(400)
    if not isinstance(attempt, str) or not 1 <= len(attempt) <= 64:
        abort(400)

    game = Training(line["moves"], color)
    game.check(actions)
    stats.save(line_id, game, attempt, duration)
    return {"ok": True}


@app.errorhandler(sqlite3.IntegrityError)
def duplicate(error):
    return {"error": "Такой вариант уже есть в этом дебюте. Измените название."}, 409


@app.errorhandler(ValueError)
def invalid(error):
    if isinstance(error, (chess.InvalidMoveError, chess.IllegalMoveError)):
        return {"error": "Недопустимый ход. Проверьте запись партии."}, 400
    return {"error": str(error)}, 400


@app.errorhandler(413)
def too_large(error):
    return {"error": "Размер запроса превышает 1 МБ."}, 413


if __name__ == "__main__":
    app.run(port=int(os.environ.get("PORT", 5000)))
