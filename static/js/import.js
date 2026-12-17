// Совпадающие названия нумеруются в пределах одного дебюта и одной загрузки.
export function prepareVariants(games, opening, name, number) {
    const names = new Map();
    const variants = [];
    for (let i = 0; i < games.length; i++) {
        if (number && i + 1 !== number) continue;
        const game = games[i];
        if (game.invalid) throw Error('Проверьте ходы и начальную позицию партии №' + (i + 1) + '.');
        const title = opening.trim() || game.opening.trim() || 'Импорт';
        const base = name.trim() || (game.name !== '?' && game.name.trim()) || 'Вариант ' + (i + 1);
        if (!names.has(title)) names.set(title, new Set());
        const used = names.get(title);
        let label = base;
        for (let j = 2; used.has(label); j++) {
            const suffix = ' (' + j + ')';
            label = Array.from(base).slice(0,80 - suffix.length).join('') + suffix;
        }
        used.add(label);
        variants.push({opening:title, name:label, moves:game.moves});
    }
    if (!variants.length) throw Error('Выберите партию из списка.');
    return variants;
}
