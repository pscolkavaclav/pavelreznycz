"""Generate the GitHub Pages entry point from the local content database."""
from collections import defaultdict
from contextlib import closing
from datetime import datetime
from html import escape
from itertools import groupby
import json
import re
from string import Template

from content_db import ROOT, SOURCE, connect, initialize, texts


def link(url, label):
    if not url:
        return f'<span>{label}</span>'
    return f'<a href="{escape(url)}">{label} ↗</a>'


def group(title, body):
    if not body:
        return ''
    return f'<details><summary>{title}</summary>{body}</details>'


def entry(title, subtitle):
    return f'<article><strong>{title}</strong><small>{subtitle}</small></article>'


def schedule(events):
    months = {12: 'Prosinec', 1: 'Leden', 2: 'Únor', 3: 'Březen'}
    result = []
    for (year, month), dates in groupby(sorted(events), lambda e: (e[0].year, e[0].month)):
        rows = ''.join(
            f'<article><time datetime="{date.isoformat()}">{date.day}. {month}. · {date:%H:%M}</time>'
            f'<strong>{name}</strong>{action}</article>'
            for date, name, action in dates
        )
        result.append(group(f'{months[month]} {year}', rows))
    return ''.join(result).replace('<details>', '<details open>', 1)


def build(db):
    sections = defaultdict(list)
    events = []
    for row in db.execute('SELECT * FROM items WHERE deleted_at IS NULL ORDER BY id'):
        elements = json.loads(row['elements'])
        lines = [escape(t) for e in elements.values() for t in texts(e) if t != 'Read more']
        urls = re.findall(r'https?://[^" ]+', row['elements'])
        url = urls[0] if urls else ''
        section = row['section']
        if section == 'terminy':
            date, name, label = lines
            if label == 'Vstupenky' and not url:
                label = 'Bez odkazu'
            events.append((datetime.strptime(date, '%d.%m.%Y, %H:%M'), name, link(url, label)))
            continue
        if section == 'role':
            year, role, venue = lines
            item = entry(role, f'{year} · {venue}')
        elif section == 'aktivity':
            item = entry(lines[-1], '<br>'.join(lines[:-1]))
        elif section == 'oceneni':
            item = entry(lines[0], ' '.join(lines[1:]))
        elif section == 'tisk':
            item = entry(link(url, lines[-2]), lines[-1])
        elif section == 'media':
            item = entry(link(url, escape(row['label'])), 'Záznam')
        sections[section].append(item)

    pages = json.loads(SOURCE)['page']['A']['A']
    bio = [escape(t) for e in pages[1]['E'] for t in texts(e)]
    template = Template((ROOT / 'page.html').read_text())
    return template.substitute(
        bio=bio[1], quote=bio[2].lstrip('“').split('.')[0],
        program=schedule(events) or '<p>Momentálně nejsou vypsané žádné termíny.</p>',
        career=''.join(group(title, ''.join(sections[key])) for key, title in
                       [('role', 'Divadelní role'), ('aktivity', 'Další umělecké aktivity'),
                        ('oceneni', 'Ocenění a nominace')]),
        media=''.join(sections['media']), press=group('Tisk a rozhovory', ''.join(sections['tisk']))
    )


if __name__ == '__main__':
    with closing(connect()) as db:
        initialize(db)
        (ROOT / 'index.html').write_text(build(db))
