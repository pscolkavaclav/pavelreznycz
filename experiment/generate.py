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
    if key in ('vzdelani', 'oceneni', 'aktivity', 'tisk'):
        content = '<details>' + content.replace('<h2>', '<summary>').replace('</h2>', '</summary>') + '</details>'
    return f'<section id="{key}">{content}</section>'

rays = ''.join(f'<path transform="rotate({i})" d="M-5 0V99H5V0Z"/>' for i in range(0,360,20))
page = Template((root/'template.html').read_text()).substitute(
    rays=rays, sections='\n'.join(map(render, order)))
(root/'index.html').write_text(page)
