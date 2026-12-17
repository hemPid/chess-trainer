// Результаты приходят из SQLite от самой новой попытки к самой старой.
const perfect = row => row.mistakes === 0 && row.hints === 0;

export function summary(results) {
    const totals = {count:results.length, perfect:0, hints:0, mistakes:0, duration:0};
    let correct = 0;
    for (const row of results) {
        correct += row.correct_moves;
        totals.mistakes += row.mistakes;
        totals.hints += row.hints;
        totals.duration += row.duration;
        if (perfect(row)) totals.perfect++;
    }
    const moves = correct + totals.mistakes;
    const percent = moves ? 100 * correct / moves : 0;
    // Как round в Python, при точной половине выбираем чётное число.
    totals.accuracy = percent % 2 === 0.5 ? Math.floor(percent) : Math.round(percent);
    return totals;
}

export function status(history) {
    if (!history.length) return 'Не изучен';
    if (history.length >= 5 && history.slice(0,5).every(perfect)) return 'Закреплён';
    if (history.length >= 3 && history.slice(0,3).every(perfect)) return 'Освоен';
    return 'Изучается';
}

function group(rows, key) {
    const groups = new Map();
    for (const row of rows) {
        const id = key(row);
        if (!groups.has(id)) groups.set(id, []);
        groups.get(id).push(row);
    }
    return groups;
}

export function calendar(results, today) {
    const days = group(results, row => row.created_at.slice(0,10));
    // Используем календарную дату сервера независимо от часового пояса браузера.
    const date = offset => new Date(Date.parse(today) - offset * 86400000).toISOString().slice(0,10);
    const first = days.has(today) ? 0 : 1;
    let streak = 0;
    while (days.has(date(first + streak))) streak++;
    const points = [];
    for (let i = 29; i >= 0; i--) {
        const key = date(i);
        const day = key.slice(8,10) + '.' + key.slice(5,7);
        points.push({day, ...summary(days.get(key) || [])});
    }
    return {streak, points};
}

export function progress(openings, results) {
    const histories = group(results, row => row.line_id);
    const lines = new Map();
    const groups = new Map();
    for (const opening of openings) {
        let mastered = 0;
        const attempts = [];
        for (const line of opening.lines) {
            const history = histories.get(line.id) || [];
            const label = status(history);
            if (label === 'Освоен' || label === 'Закреплён') mastered++;
            lines.set(line.id, {id:line.id, opening:opening.name, name:line.name, label, ...summary(history)});
            for (const row of history) attempts.push(row);
        }
        groups.set(opening.id, {...summary(attempts), mastered, total:opening.lines.length});
    }
    const difficult = [...lines.values()].filter(line => line.count)
        .sort((a,b) => a.accuracy - b.accuracy || a.opening.localeCompare(b.opening,'ru')
            || a.name.localeCompare(b.name,'ru')).slice(0,5);
    return {lines, groups, difficult};
}
