"""Descriptive paired seed-bootstrap intervals for the fixed simulation panel."""
import json
from pathlib import Path
from random import Random
from sys import argv


def cell(trace_dir, policy, challenger, control, opponent, start, count):
    deltas = {}
    for seed in range(start, start + count):
        delta = 0
        for first in (0, 1):
            outcomes = []
            for deck in (challenger, control):
                file = trace_dir / f"{policy}-{deck}-{opponent}-{seed}-{first}.json"
                record = json.loads(file.read_text(encoding="utf-8"))
                assert record["seed"] == seed and record["customFirst"] == bool(first)
                outcome = record["outcome"]
                assert outcome in ("custom_win", "original_win", "unresolved")
                outcomes.append(outcome)
            if "unresolved" in outcomes:
                return None
            delta += int(outcomes[0] == "custom_win") - int(outcomes[1] == "custom_win")
        deltas[seed] = delta
    return deltas


def interval(deltas, n_opponents):
    if deltas is None:
        return None
    values = list(deltas.values())
    rng = Random(75019)
    denom = len(values) * 2 * n_opponents
    draws = sorted(sum(rng.choices(values, k=len(values))) for _ in range(10000))
    return {
        "delta_points": round(100 * sum(values) / denom, 2),
        "interval_95_points": [round(100 * draws[i] / denom, 2) for i in (250, 9749)],
    }


def analyze(trace_dir, summary):
    policies = sorted({key.split("/")[1] for key in summary["batches"]})
    result = {}
    opponents = summary["opponents"]
    for pair, (challenger, control) in summary["groups"].items():
        for policy in policies:
            batches = {}
            for opponent in opponents:
                batches[opponent] = cell(trace_dir, policy, challenger, control,
                                         opponent, summary["seedStart"], summary["seedCount"])
                batch = summary["batches"][f"{pair}/{policy}/{opponent}"]
                if batches[opponent] is not None:
                    assert sum(batches[opponent].values()) == batch["customOnlyWins"] - batch["prebuiltOnlyWins"]
                else:
                    assert batch["bothValid"] < summary["seedCount"] * 2
            aggregate = None
            if all(d is not None for d in batches.values()):
                aggregate = {seed: sum(d[seed] for d in batches.values())
                             for seed in range(summary["seedStart"], summary["seedStart"] + summary["seedCount"])}
            result[f"{pair}/{policy}"] = {
                **{opponent: interval(d, 1) for opponent, d in batches.items()},
                "equal_weight_panel": interval(aggregate, len(opponents)),
            }
    return {"bootstrap_repetitions": 10000, "bootstrap_seed": 75019,
            "resampling_unit": "seed (both seats and every included opponent)", "results": result}


if __name__ == "__main__":
    summary = json.loads(Path(argv[2]).read_text(encoding="utf-8"))
    print(json.dumps(analyze(Path(argv[1]), summary), indent=2))
