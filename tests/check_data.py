"""Check the question data. Usage: python3 tests/check_data.py"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
# element: topics, questions, exam size, pass mark
SPEC = {"1": (24, 144, 24, 18), "3": (100, 600, 100, 75), "6": (47, 616, 100, 75), "7": (100, 600, 100, 75),
        "7R": (50, 300, 50, 38), "8": (50, 300, 50, 38), "9": (50, 300, 50, 38)}
DASH = re.compile("[\u2013\u2014]")
LETTER = re.compile(r"\b(option|choice|answer)s? \(?[A-D]\b")


def load(element):
    """Each data file is one JavaScript assignment line followed by plain JSON."""
    return json.loads((ROOT / f"data/element{element}.js").read_text(encoding="utf8").split("\n", 1)[1])


errors, ids, flags = [], set(), 0
app = (ROOT / "js/app.js").read_text(encoding="utf8")
for el, (n_topics, n_questions, exam, need) in SPEC.items():
    d, here = load(el), set()
    if (len(d["topics"]), d["exam"], d["pass"]) != (n_topics, exam, need):
        errors.append(f"element {el}: wrong topic count, exam size or pass mark")
    if not re.search(rf'\b"?{el}"?: {{ short: "[^"]+", name: "{re.escape(d["name"])}", exam: {exam}, pass: {need}, pool: {n_questions}\b', app):
        errors.append(f"element {el}: META in js/app.js does not match the data")
    for t in d["topics"]:
        if (el != "6" and len(t["q"]) != 6) or t["sub"] not in d["subs"] or len(t["lesson"].split()) < 60 or len(t["key"]) < 2:
            errors.append(f"topic {t['id']}: incomplete")
        if DASH.search(t["lesson"] + "".join(t["key"])) or LETTER.search(t["lesson"] + "".join(t["key"])):
            errors.append(f"topic {t['id']}: dash or option letter in the lesson")
        for q in t["q"]:
            if q["id"] in ids or not q["id"].startswith("6A" if el == "6" else t["id"] + t["sub"]):
                errors.append(f"{q['id']}: duplicate id or wrong topic")
            ids.add(q["id"]); here.add(q["id"])
            if len(q["o"]) != 4 or q["a"] not in range(4) or not all(q["o"]) or q["o"].count(q["o"][q["a"]]) != 1:
                errors.append(f"{q['id']}: needs 4 options and one answer that no other option repeats")
            if re.search(r"(?i)of the above|\b(both|either) a\b", " ".join(q["o"])) and not q.get("fix"):
                errors.append(f"{q['id']}: options refer to each other, so their order must be fixed")
            named = re.search(r"Fig(?:ure|\.)\s*(\d[A-Z]\d+)", q["q"])
            if named and q.get("fig") != named[1] or q.get("fig") and q["fig"] not in d["figs"]:
                errors.append(f"{q['id']}: figure missing or wrong")
            own = q.get("why", "") + " " + q.get("flag", "")
            if len(q.get("why", "").split()) < 8 or DASH.search(own) or LETTER.search(own):
                errors.append(f"{q['id']}: explanation missing, or has a dash or option letter")
            if re.search("[\ufffd\u00ad\u200b]", q["q"] + "".join(q["o"]) + own):
                errors.append(f"{q['id']}: broken or invisible character")
            flags += "flag" in q
    if len(here) != n_questions:
        errors.append(f"element {el}: {len(here)} questions, expected {n_questions}")
    if not d["ref"] or any(not r["ids"] or not set(r["ids"]) <= here or DASH.search(r["k"] + r["v"]) for s in d["ref"] for r in s["rows"]):
        errors.append(f"element {el}: reference sheet missing, or a row has an unknown question id or a dash")
    for name, svg in d["figs"].items():
        if not svg.startswith("<svg") or re.search(r"<script|<image|href=|\son\w+=", svg):
            errors.append(f"figure {name}: not a clean SVG")
print("\n".join(errors[:60]) or f"OK: {len(ids)} questions, {flags} with a note on the official answer")
sys.exit(bool(errors))
