"""Seed-block paired intervals; only report complete cells on the held-out seeds."""
import json
from pathlib import Path
from random import Random
from sys import argv


def analyze(summary):
    phase = summary["holdout"]
    if phase is None:
        return {}
    result = {}
    for name in phase["candidates"]:
        result[name] = {}
        for cell, rows in phase["cells"].items():
            row = rows[name]
            pairs = row["deltas"]
            if row["deltaPoints"] is None:
                result[name][cell] = None
                continue
            assert len(pairs) == phase["count"]
            assert all(v in (-1, 0, 1) for pair in pairs for v in pair)
            values = [sum(pair) for pair in pairs]
            n = len(values)
            assert 50 * sum(values) / n == row["deltaPoints"]
            rng = Random(71881)
            sample = sorted(sum(rng.choices(values, k=n)) for _ in range(10000))
            result[name][cell] = {
                "delta_points": row["deltaPoints"],
                "interval_95_points": [round(50 * sample[i] / n, 2) for i in (250, 9749)],
                "extra_wins": sum(value == 1 for pair in pairs for value in pair),
                "lost_wins": sum(value == -1 for pair in pairs for value in pair),
            }
    return {"seed": 71881, "resamples": 10000, "heldout": result}


def witnesses(summary, trace_dir):
    """Count games with exact card events, not inferred contributions to a win."""
    from collections import Counter

    phase = summary["holdout"]
    result = {}
    if phase is None:
        return result
    for variant, card in (("gate-cen-snow", "cen05"), ("gate-cen-alchemist", "cen11")):
        if variant not in phase["candidates"]:
            continue
        for cell, rows in phase["cells"].items():
            policy, opponent = cell.split("/")
            out = Counter(chant=0, chant_nullified=0, cleanse=0, accuse=0) if card == "cen05" else Counter(accuse=0, immune=0)
            for seed in range(phase["start"], phase["start"] + phase["count"]):
                for first in (0, 1):
                    file = trace_dir / "holdout" / f"{policy}-{variant}-{opponent}-{seed}-{first}.json"
                    game = json.loads(file.read_text(encoding="utf-8"))
                    if game["outcome"] == "unresolved":
                        continue
                    seat = game["seats"].index("custom")
                    target = f"{seat}:{card}"
                    seen = set()
                    for i, event in enumerate(game["trace"]):
                        name = event["name"]
                        if card == "cen05":
                            if name == "counter-reveal" and event.get("id") == target:
                                seen.add("accuse")
                            if event.get("id") == target and event.get("kind") == "chant":
                                if name == "execute":
                                    seen.add("chant")
                                if name == "effect-nullified":
                                    seen.add("chant_nullified")
                            if (name == "choice" and event.get("label") == "cinnabar-clear-sin"
                                    and event["seat"] == seat and event["selected"]):
                                follow = game["trace"][i + 1]
                                if follow["name"] == "clear-sin" and follow["id"] == event["selected"][0]:
                                    seen.add("cleanse")
                        elif event.get("id") == target:
                            if name == "counter-reveal":
                                seen.add("accuse")
                            if name in ("sin-prevented", "accuse-sin-prevented"):
                                seen.add("immune")
                    out.update(seen)
            result[f"{variant}/{cell}"] = {"valid": rows[variant]["valid"], **out}
    return result

if __name__ == "__main__":
    summary = json.loads(Path(argv[1]).read_text(encoding="utf-8"))
    result = analyze(summary)
    if len(argv) >= 3:
        result["witnesses"] = witnesses(summary, Path(argv[2]))
    print(json.dumps(result, indent=2))
