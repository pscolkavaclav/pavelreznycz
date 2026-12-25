"""Build a static page from the mirrored public content."""
from pathlib import Path
from string import Template
import re

root = Path(__file__).resolve().parent
source = (root / 'data/index.html').read_text()
sections = dict(re.findall(r'<section id="(\w+)">(.*?)</section>', source, re.S))
order = 'program bio vzdelani oceneni role aktivity media tisk nabidka'.split()
assert set(order) == sections.keys()

def render(key):
    content = sections[key].replace('src="', 'src="data/').replace('poster="', 'poster="data/')
    content = content.replace('>BIO<', '>O mně<').replace('>Termíny<', '>Program<')
    content = content.replace('<video ', '<video id="trailer" ')
    if key == 'program':
        content = re.sub(r'<article><time datetime="([0-9T:-]+)">',
                         r'<article id="termin-\1"><time datetime="\1">', content)
    if key in ('vzdelani', 'oceneni', 'aktivity', 'tisk'):
        content = '<details>' + content.replace('<h2>', '<summary>').replace('</h2>', '</summary>') + '</details>'
    return f'<section id="{key}">{content}</section>'

page = Template((root/'template.html').read_text()).substitute(
    stage=(root/'stage.html').read_text(), sections='\n'.join(map(render, order)))
(root/'index.html').write_text(page)
