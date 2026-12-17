import { $, $$, post, toast } from './common.js';
import { Chess } from '../libs/chess.js';
import { forget } from './attempt.js';
import { prepareVariants } from './import.js';
import { preview, play } from './board.js';

preview();
for (const node of $$('.notation')) {
    const game = new Chess();
    node.dataset.moves.split(' ').forEach((code, i) => {
        if (i % 2 === 0) {
            const number = document.createElement('span');
            number.textContent = (i / 2 + 1) + '.';
            node.append(number, ' ');
        }
        node.append(play(game, code).san + ' ');
    });
}
const selected = document.getElementById(location.hash.slice(1));
if (selected?.matches('details')) {
    selected.open = true;
    selected.scrollIntoView();
}
if (location.hash === '#import') $('#import').showModal();
if (sessionStorage.notice) {
    toast(sessionStorage.notice);
    delete sessionStorage.notice;
}
if ($('#filter')) $('#filter').oninput = event => {
    const term = event.target.value.toLowerCase().trim();
    for (const item of $$('.opening')) {
        item.hidden = !item.textContent.toLowerCase().includes(term);
        item.open = term !== '' && !item.hidden;
    }
    $('#none').hidden = !!$('.opening:not([hidden])');
};

let remove;
for (const button of $$('[data-delete]')) button.onclick = () => {
    remove = button.dataset.delete;
    $('#delete').showModal();
};
$('#confirm-delete').onclick = async () => {
    try {
        await post('delete/' + remove, {});
        forget(Number(remove));
        location.reload();
    } catch (error) {
        $('#delete').close();
        toast(error.message);
    }
};

const pgn = $('#import textarea');
const choice = $('#game-number');
const submit = $('#import-form button');
let games = [];
let previewTimer;
let revision = 0;

function refreshGames() {
    const current = ++revision;
    clearTimeout(previewTimer);
    games = [];
    choice.replaceChildren();
    $('#game-choice').hidden = true;
    $('.error').textContent = '';
    submit.disabled = !!pgn.value.trim();
    if (!submit.disabled) return;

    previewTimer = setTimeout(async () => {
        try {
            const parsed = await post('pgn-games', {pgn:pgn.value});
            if (current !== revision) return;
            games = parsed;
            if (games.length < 2) return;
            choice.add(new Option('Все партии (' + games.length + ')', ''));
            games.forEach((game, i) => {
                const players = game.white !== '?' && game.black !== '?'
                    ? game.white + ' — ' + game.black : '';
                const title = players || game.name || 'Партия';
                choice.add(new Option((i + 1) + '. ' + title, i + 1));
            });
            $('#game-choice').hidden = false;
        } catch (error) {
            if (current === revision) $('.error').textContent = error.message;
        } finally {
            if (current === revision) submit.disabled = !games.length;
        }
    }, 250);
}

pgn.oninput = refreshGames;
$('#file').onchange = async event => {
    const file = event.target.files[0];
    if (file) {
        pgn.value = await file.text();
        refreshGames();
    }
};
$('#import-form').onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled) return;
    submit.disabled = true;
    const form = Object.fromEntries(new FormData(event.target));
    try {
        const variants = prepareVariants(games, form.opening, form.name, Number(choice.value));
        const result = await post('save', {variants});
        sessionStorage.notice = 'Импортировано вариантов — ' + result.count;
        history.replaceState(null, '', '/openings');
        location.reload();
    } catch (error) {
        submit.disabled = false;
        $('.error').textContent = error.message;
    }
};
