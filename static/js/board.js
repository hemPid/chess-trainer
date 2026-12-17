import { Chessground } from '../libs/chessground.min.js';
import { Chess } from '../libs/chess.js';
import { $, $$ } from './common.js';

export function play(game, code) {
    return game.move({from: code.slice(0,2), to: code.slice(2,4), promotion: code[4]});
}

export function preview() {
    for (const node of $$('.mini')) {
        const game = new Chess();
        for (const move of node.dataset.position.split(' ').slice(0,6)) play(game, move);
        Chessground(node, {fen:game.fen(), viewOnly:true, coordinates:false, drawable:{visible:false}});
    }
}

export function board(onMove) {
    const game = new Chess();
    const ground = Chessground($('#board'), {
        movable: {free:false, color:undefined, rookCastle:false, events:{after:move}},
        premovable:{enabled:false}, drawable:{enabled:false}, animation:{duration:220}
    });
    $('#flip').onclick = () => ground.toggleOrientation();
    $('#expand').onclick = () => {
        const big = document.body.classList.toggle('big');
        $('#expand use').setAttribute('href', '/static/images/icons.svg#' + (big ? 'shrink' : 'expand'));
        $('#expand').title = big ? 'Уменьшить доску' : 'Увеличить доску';
    };

    async function move(from, to) {
        ground.set({movable:{color:undefined}});
        let promotion = '';
        if (game.get(from).type === 'p' && '18'.includes(to[1])) {
            const dialog = $('#promotion');
            dialog.returnValue = '';
            dialog.showModal();
            await new Promise(resolve => dialog.onclose = resolve);
            promotion = dialog.returnValue;
            if (!promotion) return draw();
        }
        onMove(from + to + promotion);
    }

    function draw(locked = false) {
        const color = game.turn() === 'w' ? 'white' : 'black';
        const destinations = new Map();
        for (const {from, to} of game.moves({verbose:true})) {
            if (!destinations.has(from)) destinations.set(from, []);
            destinations.get(from).push(to);
        }
        const last = game.history({verbose:true}).at(-1);
        ground.set({
            fen:game.fen(), turnColor:color, check:game.inCheck(),
            lastMove:last ? [last.from, last.to] : undefined,
            movable:{color:locked ? undefined : color, dests:destinations}
        });
        $('#turn').textContent = game.isCheckmate() ? 'Мат' : game.isStalemate() ? 'Пат'
            : color === 'white' ? 'Ход белых' : 'Ход чёрных';
    }

    function load(moves, locked = false) {
        game.reset();
        for (const code of moves) play(game, code);
        ground.setAutoShapes([]);
        draw(locked);
    }
    return {game, ground, draw, load};
}

export function listMoves(history, position, go) {
    const container = $('#moves');
    container.replaceChildren();
    if (!history.length) container.textContent = 'Сделайте первый ход на доске';
    history.forEach((san, i) => {
        if (i % 2 === 0) {
            const number = document.createElement('span');
            number.textContent = (i / 2 + 1) + '.';
            container.append(number);
        }
        const move = document.createElement(go ? 'button' : 'b');
        move.textContent = san;
        if (go) {
            move.type = 'button';
            move.onclick = () => go(i + 1);
        }
        if (position === i + 1) move.className = 'selected';
        container.append(move);
    });
    const current = $('.selected');
    container.scrollTop = current ? current.offsetTop - container.clientHeight / 2 : 0;
}
