import test from 'node:test';
import assert from 'node:assert/strict';
import { replay } from '../static/js/attempt.js';
import { summary, calendar, progress, status } from '../static/js/progress.js';
import { prepareVariants } from '../static/js/import.js';

const moves = 'e2e4 e7e5 g1f3 b8c6 f1c4';
const attempt = {moves, color:'white', actions:[]};
const win = {line_id:1, correct_moves:8, mistakes:0, hints:0, duration:15, created_at:'2026-01-01 12:00:00'};

test('Ошибка оставляет позицию на месте, две подсказки раскрывают ход', () => {
    const game = {...attempt, actions:['d2d4', 'hint']};
    assert.equal(replay(game).hint, 'e2');
    assert.deepEqual(replay(game).played, []);
    game.actions.push('hint');
    assert.equal(replay(game).hint, 'e2e4');
    game.actions.push('e2e4');
    const state = replay(game);
    assert.equal(state.mistakes, 1);
    assert.equal(state.hints, 2);
    assert.equal(state.hint, '');
    assert.deepEqual(state.played, ['e2e4', 'e7e5']);
});

test('Продолжение за чёрных сохраняет ход и уровень подсказки', () => {
    const game = {...attempt, color:'black', actions:['e7e5', 'hint']};
    const state = replay(JSON.parse(JSON.stringify(game)));
    assert.equal(state.hint, 'b8');
    assert.equal(state.correct, 1);
    assert.deepEqual(state.played, ['e2e4','e7e5','g1f3']);
});

test('Линии с нечётным числом полуходов завершаются за оба цвета', () => {
    for (const color of ['white','black']) {
        const actions = color === 'white' ? ['e2e4','g1f3','f1c4'] : ['e7e5','b8c6'];
        const state = replay({moves,color,actions});
        assert.equal(state.finished, true);
        assert.equal(state.played.join(' '), moves);
    }
});

test('Точность считается по ходам, подсказки исключают идеальную линию', () => {
    assert.equal(summary([]).accuracy, 0);
    assert.equal(summary([{...win,mistakes:1}]).accuracy, 89);
    assert.equal(summary([{...win,hints:1}]).perfect, 0);
    assert.equal(summary([win,{...win,correct_moves:1,mistakes:1}]).accuracy, 90);
});

test('Освоение, закрепление и прерывание серии', () => {
    assert.equal(status([]),'Не изучен');
    const history = [];
    for (const label of ['Изучается','Изучается','Освоен','Освоен','Закреплён']) {
        history.unshift(win);
        assert.equal(status(history),label);
    }
    history.unshift({...win, hints:1});
    assert.equal(status(history),'Изучается');
});

test('Серия дней и график на границе года', () => {
    const yesterday = {...win,created_at:'2025-12-31 23:59:59'};
    const days = calendar([win,win,yesterday],'2026-01-01');
    assert.equal(days.streak,2);
    assert.equal(days.points.length,30);
    assert.equal(days.points.at(-1).count,2);
    assert.equal(days.points.at(-2).day,'31.12');
    assert.equal(calendar([win,yesterday],'2026-01-02').streak,2);
    assert.equal(calendar([win,yesterday],'2026-01-03').streak,0);
});

test('Рейтинг учитывает только сыгранные варианты', () => {
    const openings = [{id:5,name:'Дебют',lines:[{id:1},{id:2},{id:3}]}];
    const rows = [win,win,win,{...win,line_id:2,mistakes:1}];
    const {groups,difficult} = progress(openings,rows);
    assert.equal(groups.get(5).mastered,1);
    assert.deepEqual(difficult.map(line => line.id),[2,1]);
});

test('Выбор партии и совпадающие названия в PGN', () => {
    const first = {opening:'Дебют',name:'Кубок',moves};
    const games = [first,{...first,moves:'d2d4 d7d5'}];
    for (const name of ['', 'Линия']) {
        const variants = prepareVariants(games,'',name);
        assert.equal(variants[1].name,(name || 'Кубок') + ' (2)');
    }
    const one = prepareVariants(games,'','',2);
    assert.deepEqual(one,[games[1]]);
    assert.throws(() => prepareVariants(games,'','',3));
    assert.throws(() => prepareVariants([{...first,invalid:true}],'',''));
});
