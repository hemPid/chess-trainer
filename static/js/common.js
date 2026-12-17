export const $ = selector => document.querySelector(selector);
export const $$ = selector => [...document.querySelectorAll(selector)];
export const data = id => JSON.parse($('#' + id).textContent);
export const params = new URLSearchParams(location.search);
export const clock = seconds => [Math.floor(seconds / 60), seconds % 60]
    .map(x => String(x).padStart(2, '0')).join(':');

export async function post(path, body) {
    const response = await fetch('/api/' + path, {
        method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(body)
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw Error(result.error || 'Проверьте данные и обновите страницу.');
    return result;
}

let notification;
export function toast(message) {
    $('#toast').textContent = message;
    $('#toast').hidden = false;
    clearTimeout(notification);
    notification = setTimeout(() => $('#toast').hidden = true, 4000);
}

for (const button of $$('[data-open]')) {
    button.onclick = () => $('#' + button.dataset.open).showModal();
}
for (const button of $$('[data-close]')) button.onclick = () => button.closest('dialog').close();

let audio;
export function sound(error = false) {
    if (localStorage.mute === 'yes' || !window.AudioContext) return;
    audio ??= new AudioContext();
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.connect(gain).connect(audio.destination);
    const now = audio.currentTime;
    oscillator.frequency.value = error ? 140 : 540;
    oscillator.frequency.exponentialRampToValueAtTime(90, now + 0.08);
    gain.gain.value = 0.15;
    gain.gain.exponentialRampToValueAtTime(0.001, now + (error ? 0.25 : 0.08));
    oscillator.start();
    oscillator.stop(now + 0.26);
}

function muteIcon() {
    $('#sound').setAttribute('aria-pressed', localStorage.mute !== 'yes');
}
muteIcon();
$('#sound').onclick = () => {
    localStorage.mute = localStorage.mute === 'yes' ? 'no' : 'yes';
    muteIcon();
    sound();
};
