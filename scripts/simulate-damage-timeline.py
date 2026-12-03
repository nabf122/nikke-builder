import contextlib
import json
import math
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "nikke-calc"))

from runner import sim


def main():
    with contextlib.redirect_stdout(sys.stderr):
        try:
            run = sim.prepare(json.load(sys.stdin))
            result = sim.execute(run)
            payload = sim.payload(run, result)
            interval = 20
            count = math.ceil(result.duration / interval)
            damage = {name: [0] * count for name in run.members}
            for hit in result.hits:
                # Count a hit at the exact end of combat in the last interval.
                index = min(count - 1, int(hit.t // interval))
                damage[hit.caster][index] += hit.damage
            payload["damage_timeline"] = [
                {
                    "start": index * interval,
                    "end": min((index + 1) * interval, result.duration),
                    "damage": [damage[name][index] for name in run.members],
                }
                for index in range(count)
            ]
        except (Exception, SystemExit) as error:
            payload, _ = sim._error(error)
    sim._dump(payload, sys.stdout)


if __name__ == "__main__":
    main()
