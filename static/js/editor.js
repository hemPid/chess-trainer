import { forget } from './attempt.js';
import { Chess } from '../libs/chess.js';
import { board, play, listMoves } from './board.js';
import { $, post, data, sound } from './common.js';

const line = data('line');
const moves = line ? line.moves.split(' ') : [];
const ui = board(move => {
    moves.splice(position, moves.length, move);
    sound();
    go(moves.length);
});
let position = 0;

function go(index) {
    position = index;
    ui.load(moves.slice(0,position));
    const game = new Chess();
    const notation = moves.map(code => play(game, code).san);
    listMoves(notation, position, go);
    $('#first').disabled = $('#prev').disabled = $('#undo').disabled = !position;
    $('#next').disabled = $('#last').disabled = position === moves.length;
    $('.error').textContent = '';
}

$('#first').onclick = () => go(0);
$('#prev').onclick = () => go(position - 1);
$('#next').onclick = () => go(position + 1);
$('#last').onclick = () => go(moves.length);
$('#undo').onclick = () => {
    moves.splice(position - 1);
    go(moves.length);
};
go(moves.length);

$('#editor').onsubmit = async event => {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.target));
    try {
        await post('save', {id:line?.id, variants:[{...fields, moves:moves.join(' ')}]});
        if (line) forget(line.id);
        sessionStorage.notice = 'Вариант сохранён';
        location.href = '/openings';
    } catch (error) {
        $('.error').textContent = error.message;
    }
};
