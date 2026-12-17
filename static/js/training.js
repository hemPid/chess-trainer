import { $, $$, params, post, sound, toast, clock } from './common.js';
import { currentAttempt, remember, forget, replay } from './attempt.js';
import { board, listMoves, play } from './board.js';

const id = Number($('.controls').dataset.id);
const moves = $('.controls').dataset.moves;
const total = moves.split(' ').length;
const ui = board(submit);
let state, attempt, busy = false, failed = false;
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

function message(text, type = '') {
    $('#feedback').textContent = text;
    $('#feedback').className = 'feedback ' + type;
}

function update() {
    const number = state.color === 'white' ? Math.ceil(total / 2) : Math.floor(total / 2);
    $('#counter').textContent = 'Ваши ходы · ' + state.correct + ' из ' + number;
    $('.progress i').style.width = 100 * state.correct / number + '%';
    $('#mistakes').textContent = state.mistakes;
    $('#hints').textContent = state.hints;
    $('#hint span').textContent = state.level === 1 ? 'Показать ход' : 'Подсказка';
    $('#hint').disabled = state.level >= 2 || state.finished;
    $('#hint').hidden = failed;
    $('#retry').hidden = !failed;
    listMoves(ui.game.history(), state.position);
    for (const button of $$('[data-color]')) {
        button.setAttribute('aria-pressed', button.dataset.color === state.color);
    }
    $('#clock').textContent = clock(state.duration);
}

function start(color, resume = false) {
    if (busy) return;
    const saved = currentAttempt();
    if (resume && saved?.line_id === id && saved.moves === moves) {
        attempt = saved;
    } else {
        attempt = {line_id:id, moves, color, attempt:crypto.randomUUID(), started:Date.now(), actions:[]};
        remember(attempt);
    }
    state = replay(attempt);
    state.duration = elapsed();
    failed = false;
    ui.ground.set({orientation:state.color});
    ui.load(state.played, state.finished);
    message('Ваш ход. Вы играете ' + (state.color === 'white' ? 'белыми' : 'чёрными') + '.');
    update();
    history.replaceState(null, '', '?color=' + state.color + '&resume=1');
    if (state.level) showHint();
    if (state.finished) saveResult();
}

function elapsed() {
    return attempt.duration ?? Math.max(0, Math.floor((Date.now() - attempt.started) / 1000));
}

function record(action) {
    if (currentAttempt()?.attempt !== attempt.attempt) {
        throw Error('Тренировка устарела. Начните заново.');
    }
    attempt.actions.push(action);
    state = replay(attempt);
    state.duration = elapsed();
    if (state.finished) attempt.duration = state.duration;
    remember(attempt);
}

async function saveResult() {
    busy = true;
    try {
        const {actions, color, duration} = attempt;
        await post('result/' + id, {actions, color, duration, attempt:attempt.attempt});
        if (currentAttempt()?.attempt === attempt.attempt) forget(id);
        $('#retry').hidden = true;
        finish();
    } catch (error) {
        message('Результат не сохранён. ' + error.message, 'error');
        $('#hint').hidden = true;
        $('#retry').hidden = false;
    } finally {
        busy = false;
    }
}

async function submit(move) {
    if (busy || failed || state.finished) return ui.load(state.played, failed || state.finished);
    busy = true;
    try {
        const mistakes = state.mistakes;
        record(move);
        const right = state.mistakes === mistakes;
        ui.ground.setAutoShapes([]);
        sound(!right);
        if (!right) {
            failed = true;
            ui.ground.setAutoShapes([{orig:move.slice(2,4), brush:'red'}]);
            message('Этот ход не входит в вариант. Вернитесь и попробуйте снова.', 'error');
        } else {
            play(ui.game, move);
            ui.draw(true);
            message('Верно!', 'success');
            if (state.played.length > ui.game.history().length) {
                await pause(390);
                sound();
            }
            ui.load(state.played, state.finished);
            if (!state.finished) message('Верно! Ваш ход.', 'success');
        }
        update();
        if (state.finished) await saveResult();
    } catch (error) {
        ui.load(state.played);
        message(error.message, 'error');
    } finally {
        busy = false;
    }
}

function showHint() {
    const from = state.hint.slice(0,2);
    const to = state.hint.slice(2,4);
    ui.ground.setAutoShapes([{orig:from, dest:to || undefined, brush:'blue'}]);
    message(to ? 'Ход — ' + from + ' → ' + to + ' ' + state.hint.slice(4).toUpperCase() :
        'Сделайте ход фигурой с поля ' + from + '.');
}

function hint() {
    if (busy || !state || state.finished || failed || state.level === 2) return;
    busy = true;
    ui.draw(true);
    try {
        record('hint');
        showHint();
        update();
    } catch (error) {
        toast(error.message);
    } finally {
        busy = false;
        ui.draw();
    }
}

function finish() {
    message('Вариант пройден!', 'success');
    $('#turn').textContent = 'Тренировка завершена';
    const accuracy = Math.round(100 * state.correct / (state.correct + state.mistakes));
    $('#result h2').textContent = !state.hints && !state.mistakes ? 'Идеальная линия!' : 'Тренировка завершена';
    $('#summary').replaceChildren();
    for (const [label, value] of [['Точность',accuracy + '%'],['Верных ходов',state.correct],
            ['Ошибки',state.mistakes],['Подсказки',state.hints],['Время',clock(state.duration)]]) {
        const row = document.createElement('div');
        row.textContent = label;
        const number = document.createElement('b');
        number.textContent = value;
        row.append(number);
        $('#summary').append(row);
    }
    $('#result').showModal();
}

$('#retry').onclick = () => {
    if (busy) return;
    if (state.finished) return saveResult();
    failed = false;
    ui.load(state.played);
    message('Ваш ход');
    update();
    if (state.level) showHint();
};
$('#hint').onclick = hint;
$('#again').onclick = () => {
    $('#result').close();
    start(state.color);
};
$('#restart').onclick = () => start(state?.color || 'white');
for (const button of $$('[data-color]')) button.onclick = () => {
    if (button.dataset.color !== state?.color) start(button.dataset.color);
};
setInterval(() => {
    if (state && !state.finished) $('#clock').textContent = clock(elapsed());
}, 500);
start(params.get('color') === 'black' ? 'black' : 'white', params.has('resume'));
