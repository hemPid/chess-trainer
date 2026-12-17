import { currentAttempt } from './attempt.js';
import { $, data } from './common.js';
import { preview } from './board.js';

const variants = data('library').flatMap(op => op.lines.map(line => ({...line, opening:op.name})));
const active = currentAttempt();
let index = 0;
function show(resume) {
    const line = variants[index];
    const count = Math.ceil(line.moves.split(' ').length / 2);
    const suffix = count % 10;
    const word = count >= 11 && count <= 14 ? 'ходов' :
        suffix === 1 ? 'ход' : suffix >= 2 && suffix <= 4 ? 'хода' : 'ходов';
    $('#quick').textContent = resume ? 'В процессе' : 'Быстрая тренировка';
    $('#featured').textContent = line.opening;
    $('#line-name').textContent = line.name;
    $('#move-count').textContent = count + ' ' + word;
    $('#launch span').textContent = resume ? 'Продолжить' : 'Начать тренировку';
    $('#launch').href = '/training/' + line.id + (resume ? '?resume=1&color=' + active.color : '?color=white');
}

if (variants.length) {
    const previous = variants.findIndex(line => line.id === active?.line_id && line.moves === active.moves);
    index = Math.max(previous, 0);
    show(previous !== -1);
    $('#shuffle').hidden = variants.length === 1;
    $('#shuffle').onclick = () => {
        index = (index + 1 + Math.floor(Math.random() * (variants.length - 1))) % variants.length;
        show(index === previous);
    };
    preview();
}
window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
