"""Builds the static JSON API (api/) from the question banks in data/*.txt and validates them.

Bank format (one file per category):
  @id reseaux / @name ... / @icon ... / @desc ...   (header)
  Q: question text (can continue on next lines)
  ```                                               (optional code block)
  code
  ```
  + correct option      - wrong option              (one or more '+')
  E: explanation in English
  S: source (optional)
  D: difficulty 1 easy, 2 medium, 3 hard (required)
Blank lines separate questions.
"""
import json, pathlib, sys

ROOT = pathlib.Path(__file__).parent
API = ROOT / "public" / "api"  # Vite copies public/ as-is, so the JSON API ships with the site


def parse(path):
    cat, qs, cur, in_code = {}, [], None, False
    def flush():
        nonlocal cur
        if cur:
            qs.append(cur)
        cur = None
    for n, raw in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        line = raw.rstrip()
        if line.strip() == "```":
            in_code = not in_code
            if in_code:
                cur["code"] = ""
            continue
        if in_code:
            cur["code"] += ("\n" if cur["code"] else "") + raw
            continue
        if not line.strip():
            continue
        if line.startswith("@"):
            k, _, v = line[1:].partition(" ")
            cat[k] = v.strip()
        elif line.startswith("Q:"):
            flush()
            cur = {"q": line[2:].strip(), "o": [], "a": [], "line": n}
        elif line[:2] in ("+ ", "- "):
            if line[0] == "+":
                cur["a"].append(len(cur["o"]))
            cur["o"].append(line[2:].strip())
        elif line.startswith("E:"):
            cur["e"] = line[2:].strip()
        elif line.startswith("D:"):
            cur["d"] = int(line[2:].strip()) if line[2:].strip() in ("1", "2", "3") else 0
        elif line.startswith("S:"):
            cur["s"] = line[2:].strip()
        elif cur and "e" in cur:
            cur["e"] += " " + line.strip()
        elif cur and not cur["o"]:
            cur["q"] += "\n" + line.strip()
        else:
            sys.exit(f"{path.name}:{n}: unexpected line: {line}")
    flush()
    return cat, qs


def main():
    errors, cats, everything, seen = [], [], [], set()
    for f in sorted((ROOT / "data").glob("*.txt")):
        cat, qs = parse(f)
        for i, q in enumerate(qs):
            where = f"{f.name}:{q.pop('line')}"
            if len(q["o"]) < 2: errors.append(f"{where}: fewer than 2 options")
            if not q["a"]: errors.append(f"{where}: no correct answer")
            if not q.get("e"): errors.append(f"{where}: no explanation")
            if q.get("d") not in (1, 2, 3): errors.append(f"{where}: missing difficulty D: 1|2|3")
            key = (q["q"].lower(), q.get("code"), tuple(q["o"]))
            if key in seen: errors.append(f"{where}: duplicate question")
            seen.add(key)
            q["id"] = f"{cat['id']}-{i + 1}"
            q["multi"] = len(q["a"]) > 1
        cats.append({**cat, "count": len(qs)})
        everything.append({**cat, "count": len(qs), "questions": qs})
    if errors:
        sys.exit("\n".join(errors))
    (API / "questions").mkdir(parents=True, exist_ok=True)
    dump = lambda p, d: p.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    dump(API / "categories.json", cats)
    dump(API / "all.json", everything)
    for c in everything:
        dump(API / "questions" / f"{c['id']}.json", c)
    print(f"OK: {len(cats)} categories, {sum(c['count'] for c in cats)} questions")
    for c in cats:
        print(f"  {c['id']:<18}{c['count']}")


if __name__ == "__main__":
    main()
