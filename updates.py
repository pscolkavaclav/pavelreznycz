"""Public programme and press updates since the original export."""

# DJKT booking IDs, keyed by local performance time (including matinées).
TICKETS = {
    '2027-01-13 19:00': 257930,
    '2027-02-02 19:00': 262262,
    '2027-02-25 19:00': 257829,
    '2027-03-02 19:00': 263282,
    '2027-03-04 19:00': 263284,
    '2027-03-05 19:00': 263285,
    '2027-03-07 18:30': 263309,
    '2027-03-09 19:00': 257782,
    '2027-03-11 19:00': 263288,
    '2027-03-13 19:00': 262333,
    '2027-03-17 19:00': 257744,
    '2027-03-18 19:00': 257758,
    '2027-03-19 19:00': 261722,
    '2027-03-21 14:00': 263300,
    '2027-03-21 19:00': 258073,
    '2027-03-23 19:00': 263301,
    '2027-03-24 19:00': 262334,
    '2027-03-25 19:00': 258067,
    '2027-03-26 19:00': 263303,
    '2027-03-27 19:00': 258071,
}

KRONER = 'https://www.djkt.eu/repertoar/kouzelne-hodinky-doktora-kronera-2026'
EVENT_INFO = {
    '2027-01-15 20:00': ('https://www.obec-bolkov.cz/udalosti-v-obci/akce-v-okoli/ples-mesta-blovice-1234_554cs2674.html', 'Info o plese'),
    '2027-03-04 11:00': ('https://www.djkt.eu/repertoar/sestra-v-akci-2026', 'Zadáno'),
    '2027-03-07 15:00': (KRONER, 'Vyprodáno'),
    '2027-03-30 11:00': (KRONER, 'Zadáno'),
    '2027-03-31 11:00': (KRONER, 'Zadáno'),
}

PRESS = [
    ('photos/tisk-novinky-sestra.webp', 'Pavel Režný diriguje muzikál Sestra v akci', 'Irena Štěrbová',
     'Novinky.cz · 16. 11. 2026', 'S manželkou jsme si největšími kritiky, ale na jevišti nás spojuje důvěra',
     'Pavel Režný o tom, jak střídá jeviště s dirigentským pultem a jak s Charlotte zkoušeli Sestru v akci.',
     'https://www.novinky.cz/clanek/kultura-divadlo-herec-pavel-rezny-s-manzelkou-jsme-si-nejvetsimi-kritiky-ale-na-jevisti-nas-spojuje-duvera-40607730'),
    ('photos/tisk-blesk-ina.jpg', 'Pavel Režný v černém společenském oděvu na Cenách Thálie', 'Profimedia',
     'Blesk.cz · 9. 11. 2026', 'Móda významných událostí očima Iny T.',
     'Ina T. hodnotí, jak Pavel Režný pojal slavnostní dress code při předávání Cen Thálie.',
     'https://www.blesk.cz/clanek/celebrity-modni-policie/852276/moda-vyznamnych-udalosti-ocima-iny-t-velke-vecerni-a-jeste-vetsi-prohresky.html'),
    ('photos/tisk-prima-thalie.jpg', 'Pavel Režný v Národním divadle na Cenách Thálie', 'Profimedia.cz',
     'Prima Ženy · 5. 10. 2026', 'Módní alarm z Thálií',
     'Mezi hosty, jejichž oblečení zaujalo módní redakci, byl i Pavel Režný.',
     'https://zeny.iprima.cz/modni-alarm-z-thalii-elegan-roku-byl-petr-narozny-523536'),
    ('photos/tisk-blesk-thalie.jpg', 'Pavel Režný při příchodu na Ceny Thálie', 'Martin Hykl / Blesk, CNC',
     'Blesk.cz · 3. 10. 2026', 'Divočina na Cenách Thálie',
     'Reportáž z příchodu hostů do Národního divadla zachycuje i Pavla Režného a jeho volbu večerního oblečení.',
     'https://www.blesk.cz/clanek/celebrity-ceske-celebrity/849606/divocina-na-cenach-thalie-muzske-bradavky-daniela-spinar-jako-ruda-sonja-a-polivka-s-vnadnou-kraskou.html'),
]
