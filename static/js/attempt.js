// Для восстановления достаточно записи действий и исходной линии.
export function replay(attempt) {
    const moves = attempt.moves.split(' ');
    let position = attempt.color === 'black' ? 1 : 0;
    let correct = 0, mistakes = 0, level = 0, hints = 0;
    for (const action of attempt.actions) {
        if (action === 'hint') {
            if (level < 2) {
                level++;
                hints++;
            }
        } else if (action === moves[position]) {
            correct++;
            level = 0;
            position = Math.min(moves.length, position + 2);
        } else {
            mistakes++;
        }
    }
    const hint = level === 1 ? moves[position].slice(0,2) : level === 2 ? moves[position] : '';
    return {color:attempt.color, correct, mistakes, level, hints, hint, position,
        played:moves.slice(0,position), finished:position === moves.length};
}

export function currentAttempt() {
    return JSON.parse(localStorage.getItem('chess-training') || 'null');
}

export function remember(attempt) {
    localStorage.setItem('chess-training', JSON.stringify(attempt));
}

export function forget(id) {
    if (currentAttempt()?.line_id === id) localStorage.removeItem('chess-training');
}
