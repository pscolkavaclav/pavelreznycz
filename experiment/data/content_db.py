"""SQLite-backed elements of the published Canva document."""
import argparse
import json
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PREFIX = "window['bootstrap'] = JSON.parse("
BEFORE, DATA = (ROOT / "original.html").read_text().split(PREFIX, 1)
ENCODED, AFTER = DATA.split("');", 1)
# Decode the single-quoted JavaScript string without executing any script.
SOURCE = json.loads('"' + ENCODED[1:].replace("\\'", "'").replace('"', '\\"') + '"')


def connect(path=ROOT / "content.sqlite3"):
    db = sqlite3.connect(path)
    db.row_factory = sqlite3.Row
    return db


def texts(element):
    if element["A?"] == "K":
        yield from (t.strip() for t in element["a"]["C"]["A"] if t.strip())
    for child in element["c"] if element["A?"] == "H" else []:
        yield from texts(child)


def records(pages):
    # The export stores absolute coordinates and a separate stacking order.
    # Keep the original indices even for multi-element cards.
    for number, page in enumerate(pages):
        elements = page["E"]
        if number == 4:
            for indices in ([1, 4, 7], [3, 6, 9], [2, 5, 8], [10], [12], [13]):
                label = list(texts(elements[indices[-1]]))[-1]
                yield "aktivity", label, number, indices
        elif 13 <= number <= 18:
            indices = [i for i in range(len(elements)) if (number, i) != (13, 5)]
            caption = next(elements[i] for i in indices if elements[i]["A?"] == "K")
            yield "media", next(texts(caption)), number, indices
        else:
            if number == 3:
                section = "role"
            elif number == 5:
                section = "oceneni"
            elif 6 <= number <= 12:
                section = "tisk"
            elif 20 <= number <= 23:
                section = "terminy"
            else:
                continue
            for i, element in enumerate(elements):
                if element["A?"] != "H":
                    continue
                lines = [t for t in texts(element) if t != "Read more"]
                yield section, " · ".join(lines)[:180], number, [i]


def initialize(db):
    pages = json.loads(SOURCE)["page"]["A"]["A"]
    with db:
        db.execute("BEGIN IMMEDIATE")
        db.execute("""
            CREATE TABLE IF NOT EXISTS items (
                id INTEGER PRIMARY KEY,
                section TEXT NOT NULL,
                label TEXT NOT NULL,
                page INTEGER NOT NULL,
                elements TEXT NOT NULL,
                deleted_at TEXT
            )
        """)
        if db.execute("SELECT 1 FROM items LIMIT 1").fetchone():
            return
        for section, label, page, indices in records(pages):
            elements = {i: pages[page]["E"][i] for i in indices}
            db.execute("INSERT INTO items(section,label,page,elements) VALUES(?,?,?,?)",
                       (section, label, page, json.dumps(elements, ensure_ascii=False)))


def set_hidden(db, item_id, hidden):
    timestamp = "COALESCE(deleted_at, CURRENT_TIMESTAMP)" if hidden else "NULL"
    with db:
        result = db.execute(
            f"UPDATE items SET deleted_at = {timestamp} WHERE id = ?", (item_id,)
        )
        if not result.rowcount:
            raise ValueError(f"Položka {item_id} neexistuje.")


def document(db):
    data = json.loads(SOURCE)
    pages = data["page"]["A"]["A"]
    # Event rows use absolute Y positions. Reuse the earlier slots when
    # a date is hidden, keeping the order of the remaining performances.
    slots = {i: sorted(e["A"] for e in pages[i]["E"] if e["A?"] == "H")
             for i in range(20, 24)}
    for row in db.execute("SELECT page, elements, deleted_at FROM items"):
        elements = pages[row["page"]]["E"]
        for index, value in json.loads(row["elements"]).items():
            elements[int(index)] = None if row["deleted_at"] else value
    for page in pages:
        page["E"] = [element for element in page["E"] if element is not None]
    for number, positions in slots.items():
        dates = [e for e in pages[number]["E"] if e["A?"] == "H"]
        for date, top in zip(sorted(dates, key=lambda e: e["A"]), positions):
            date["A"] = top
        if not dates:
            pages[number]["E"] = []
    pages[:] = [page for page in pages if page["E"]]
    return data


def render(db):
    source = json.dumps(document(db), ensure_ascii=False, separators=(",", ":"))
    encoded = json.dumps(source, ensure_ascii=False).replace("<", "\\u003c")
    return (BEFORE + PREFIX + encoded + ");" + AFTER).encode()


def manage():
    parser = argparse.ArgumentParser(description="Správa položek webu")
    commands = parser.add_subparsers(dest="action", required=True)
    commands.add_parser("list").add_argument("section", nargs="?")
    for action in ("hide", "restore"):
        commands.add_parser(action).add_argument("id", type=int)
    args = parser.parse_args()
    db = connect()
    initialize(db)
    if args.action == "list":
        for row in db.execute("SELECT id, section, label, deleted_at FROM items ORDER BY id"):
            if not args.section or args.section == row["section"]:
                state = "skryto" if row["deleted_at"] else "vidět"
                print(row["id"], state, row["section"], row["label"], sep="\t")
    else:
        try:
            set_hidden(db, args.id, args.action == "hide")
        except ValueError as error:
            parser.error(str(error))


if __name__ == "__main__":
    manage()
