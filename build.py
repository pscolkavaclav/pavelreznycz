"""Generate the GitHub Pages entry point from the local content database."""
from collections import defaultdict
from contextlib import closing
from datetime import datetime
from html import escape
from itertools import groupby
import json
import re
from string import Template

from updates import EVENT_INFO, PRESS, TICKETS
from content_db import ROOT, SOURCE, connect, initialize, texts


def link(url, label):
    if not url:
        return f'<span>{label}</span>'
    attrs = ' target="_blank" rel="noopener"' if url.startswith(('https://', 'http://', '//')) else ''
    return f'<a href="{escape(url)}"{attrs}>{label}</a>'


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


def clean(text):
    return escape(text.strip().replace('Mamma mia!', 'Mamma Mia!').replace(' - ', ' – ')
                  .replace('cenu thálie', 'Cenu Thálie')
                  .replace('širší nominace', 'Širší nominace')
                  .replace('muzikál- redakční', 'muzikál – redakční')
                  .replace('divadla josefa kajetána tyla v plzni', 'Divadla Josefa Kajetána Tyla v Plzni')
                  .replace('mimořádný mělecký', 'mimořádný umělecký')
                  .replace('(Andílci Plzeň,', '(Andílci Plzeň),'))


def paragraphs(lines):
    return ''.join(f'<p>{clean(line)}</p>' for line in lines)


ALTS = {
    'MAGKS2iOeI4': 'Budova Nové scény Divadla J. K. Tyla v Plzni',
    'MAGKYar0tBI': 'Pavel Režný při dirigování',
    'MAGKYrGtCbg': 'Pavel Režný diriguje podle partitury',
    'MAGKYsXcyi0': 'Pavel Režný u klavíru na jevišti',
    'MAGKYrdbpuQ': 'Pavel Režný u dirigentského pultu',
    'MAGKYq3l2hc': 'Pavel Režný hraje na klavír',
    'MAGKYrAVuY8': 'Pavel Režný moderuje s mikrofonem v ruce',
}


def photo(elements, alt=None):
    for identifier in re.findall(r'"A\?": "d", "A": "(MA[\w-]+)"', elements):
        path = f'photos/{identifier}.webp'
        if (ROOT / path).is_file():
            if alt is not None:
                alt = ALTS.get(identifier, alt)
            return f'<img src="{path}" loading="lazy" decoding="async" alt="{alt or ""}">'
    raise ValueError('Chybí fotografie položky')


def gallery(items, limit, label):
    def grid(cards):
        return '<div class="grid">' + '\n'.join(cards) + '</div>'
    rest = items[limit:]
    return grid(items[:limit]) + (group(f'{label} ({len(rest)})', grid(rest)) if rest else '')


def build(db):
    source = json.loads(SOURCE)['page']
    pages = source['A']['A']
    sections = defaultdict(list)
    events = []
    for row in db.execute('SELECT * FROM items WHERE deleted_at IS NULL ORDER BY id'):
        elements = json.loads(row['elements']).values()
        lines = [clean(t) for e in elements for t in texts(e) if t != 'Read more']
        urls = re.findall(r'https?://[^" ]+', row['elements'])
        url = urls[0] if urls else ''
        section = row['section']
        if section == 'terminy':
            date, name, label = lines
            start = datetime.strptime(date, '%d.%m.%Y, %H:%M')
            key = start.isoformat(' ', timespec='minutes')
            if key in TICKETS:
                url = f'https://rezervace.plzenskavstupenka.cz/Hall/Event?eventId={TICKETS[key]}&mrsid=6'
                label = 'Vstupenky'
            elif key in EVENT_INFO:
                url, label = EVENT_INFO[key]
            events.append((start, name, link(url, label)))
            continue
        if section == 'role':
            year, role, venue = lines
            item = f'<article>{photo(row["elements"], f"Pavel Režný jako {role}")}<h3>{role}</h3><small>{year} · {venue}</small></article>'
            sections[section].append((int(year), item))
            continue
        if section == 'aktivity':
            if lines[-1] == 'Dirigent':
                lines[:0] = ['Dracula – hudební režie CD, DJKT Plzeň, 2026',
                             'Jsme (nejen) muzikál!, DJKT Plzeň, 2026']
            works = ''.join(f'<li>{line}</li>' for line in lines[:-1])
            item = f'<article>{photo(row["elements"], lines[-1])}<h3>{lines[-1]}</h3><ul>{works}</ul></article>'
        elif section == 'oceneni':
            item = entry(lines[0], ' '.join(lines[1:]))
        elif section == 'tisk':
            related = ''.join(link(u, 'Další recenze' if 'recenze-' in u else 'Web magazínu')
                              for u in urls[1:])
            item = (f'<article>{photo(row["elements"])}<small>{lines[-1]}</small>'
                    f'<h3>{link(url, lines[-2])}</h3><p>{" ".join(lines[:-2])}</p>{related}</article>')
        elif section == 'media':
            description = next(e['c'][0] for e in elements
                               if e['A?'] == 'H' and e['c'][0]['A?'] == 'K')
            title = clean(row['label']).replace('prostějovský', 'Prostějovský')
            title = title[0].upper() + title[1:]
            video = source['F'][0]
            if video['id'] in row['elements']:
                visual = (f'<video controls playsinline preload="none" aria-label="{title}" '
                          f'poster="public/{video["posterframes"][0]["A"]}" '
                          f'src="public/{video["files"][0]["url"]}"></video>')
            else:
                visual = photo(row['elements'])
            item = (f'<article>{visual}<div><h3>{title}</h3>{paragraphs(texts(description))}'
                    f'{link(url, "Přejít na záznam")}</div></article>')
        sections[section].append(item)

    def page_text(number):
        return [t for e in pages[number]['E'] for t in texts(e)]

    bio = page_text(1)
    education = []
    for cell in pages[2]['E'][0]['c'].values():
        field, school, period = map(clean, cell['B']['A']['C']['A'])
        education.append(entry(field, f'{school}<br>{period}'))
    offer = page_text(24)
    roles = [html for _, html in sorted(sections['role'], key=lambda x: -x[0])]
    recent = [
        f'<article><img src="{image}" loading="lazy" decoding="async" alt="{escape(alt)}">'
        f'<small>{source} · Foto: {credit}</small><h3>{link(url, title)}</h3><p>{description}</p></article>'
        for image, alt, credit, source, title, description, url in PRESS
    ]
    # The raw template is public too, so only the built page may be indexed.
    template = Template((ROOT / 'page.html').read_text().replace(
        'content="noindex"', 'content="max-image-preview:large"'))
    return template.substitute(
        bio=clean(bio[1]), quote=clean(bio[2].lstrip('“')),
        story=paragraphs([bio[3], bio[4].rstrip('”')]),
        education=paragraphs(page_text(2)[1:]) + ''.join(education),
        program=schedule(events) or '<p>Momentálně nejsou vypsané žádné termíny.</p>',
        roles=gallery(roles, 6, 'Další role'),
        activities=gallery(sections['aktivity'], 6, ''),
        awards=''.join(sections['oceneni']),
        press=gallery(recent + sections['tisk'], 4, 'Další články'),
        media='\n'.join(sections['media']),
        offer=paragraphs([offer[-1], offer[0].lstrip('“').replace('emailem', 'e-mailem'),
                          offer[1].rstrip('„')])
    )


if __name__ == '__main__':
    with closing(connect()) as db:
        initialize(db)
        (ROOT / 'index.html').write_text(build(db))
