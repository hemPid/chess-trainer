import chess


class Training:
    def __init__(self, moves, color):
        self.moves = moves.split()
        self.color = color
        self.correct = 0
        self.mistakes = 0
        self.hints = 0

    def check(self, actions):
        board = chess.Board()
        if self.color == "black":
            board.push_uci(self.moves[0])

        for action in actions:
            # board.ply() — количество уже сыгранных полуходов.
            position = board.ply()
            if position == len(self.moves):
                raise ValueError("После конца линии есть лишние ходы.")
            if action == "hint":
                self.hints += 1
            elif action == self.moves[position]:
                self.correct += 1
                board.push_uci(action)
                if position + 1 < len(self.moves):
                    board.push_uci(self.moves[position + 1])  # Ответ соперника
            else:
                if not isinstance(action, str) or chess.Move.from_uci(action) not in board.legal_moves:
                    raise ValueError("Недопустимый ход.")
                self.mistakes += 1

        if board.ply() < len(self.moves):
            raise ValueError("Вариант ещё не пройден.")
