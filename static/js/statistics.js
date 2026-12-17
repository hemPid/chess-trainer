import { $, $$, data } from './common.js';
import { calendar, progress, summary } from './progress.js';

const results = data('history');
const {lines, groups, difficult} = progress(data('library'), results);
const {streak, points} = calendar(results, $('#history').dataset.today);
const totals = {...summary(results), streak};

function format(key, value) {
    if (key === 'accuracy') return value + '%';
    if (key === 'duration') {
        return Math.floor(value / 3600) + ' ч ' + Math.floor(value / 60) % 60 + ' мин ' + value % 60 + ' с';
    }
    return value;
}

for (const node of $$('[data-stat]')) {
    const key = node.dataset.stat;
    node.textContent = format(key, totals[key]);
}
for (const node of $$('[data-opening]')) {
    const {opening, key} = node.dataset;
    node.textContent = format(key, groups.get(Number(opening))[key]);
}
for (const node of $$('[data-mastered]')) {
    node.textContent = groups.get(Number(node.dataset.mastered)).mastered;
}
for (const bar of $$('[data-progress]')) {
    const group = groups.get(Number(bar.dataset.progress));
    bar.style.width = group.mastered / group.total * 100 + '%';
}
for (const node of $$('[data-status]')) {
    node.textContent = lines.get(Number(node.dataset.status)).label;
}

function addRow(template, line, result) {
    const row = template.content.querySelector('a').cloneNode(true);
    row.href = '/training/' + line.id;
    row.querySelector('div b').textContent = line.opening;
    row.querySelector('small').textContent = line.name;
    let accuracy = line.accuracy;
    if (result) {
        row.href += '?color=' + result.color;
        row.querySelector('.side').classList.add(result.color);
        const date = result.created_at;
        row.querySelector('.stamp').textContent = date.slice(8,10) + '.' + date.slice(5,7) + ' · ' + date.slice(11,16);
        accuracy = summary([result]).accuracy;
    }
    row.querySelector(':scope > b').textContent = accuracy + '%';
    template.parentNode.append(row);
}

if ($('#recent-row')) {
    for (const row of results.slice(0,5)) addRow($('#recent-row'), lines.get(row.line_id), row);
}
if ($('#difficult-row')) {
    for (const line of difficult) addRow($('#difficult-row'), line);
}
for (const axis of $$('.axis')) {
    axis.children[0].textContent = points[0].day;
    axis.children[1].textContent = points[14].day;
}
for (const chart of $$('.bars')) {
    const key = chart.dataset.key;
    const max = key === 'accuracy' ? 100 : Math.max(1, ...points.map(p => p.count));
    for (const point of points) {
        const column = document.createElement('div');
        const label = key === 'accuracy' ? point.accuracy + '%' : point.count;
        column.dataset.label = point.day + ' · ' + (point.count ? label : 'нет игр');
        column.setAttribute('aria-label', column.dataset.label);
        column.tabIndex = 0;
        const bar = document.createElement('i');
        bar.style.height = point[key] / max * 100 + '%';
        column.append(bar);
        chart.append(column);
    }
}
