"""Measure movement in small areas of Chrome screenshots on the Colab T4."""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
import torch


def compare(folder, trace):
    files = [folder / f"{trace['id']}-{i}.png" for i in range(len(trace["ms"]))]
    if len(files) < 4 or any(not f.is_file() for f in files):
        return {"ok": False, "error": "incomplete capture"}
    batch = np.stack([np.asarray(Image.open(f).convert("RGB")) for f in files])
    pixels = torch.as_tensor(batch, device="cuda", dtype=torch.float32)
    diff = (pixels - pixels[0]).abs()
    if "control" in trace:
        # The play/pause button overlaps the lower right corner. A pointer
        # highlight on the control is independent of the walking animation.
        x, y = trace["control"]
        diff[:, max(y, 0):, max(x, 0):] = 0

    change = diff.mean((1, 2, 3))
    fraction = (diff.amax(-1) > 12).float().mean((1, 2))
    peak = float(change.max())
    area = float(fraction.max())
    late = float((pixels[-2] - pixels[-1]).abs().mean())
    still = trace["expected"] == "static"
    # Restored notices self-dismiss after 3.1 s. The walking cat loops.
    check_stop = not still and not trace["label"].startswith("walk") and "restored" not in trace["label"]
    regular = all(0 < b-a < 850 for a, b in zip(trace["ms"], trace["ms"][1:]))
    if still:
        visible = peak < 0.2 and area < 0.002
    else:
        visible = peak > 1.5 and area > 0.015
    stopped = not check_stop or (trace["ms"][-2] >= 3000 and late < 0.2)
    return {
        "ok": bool(regular and visible and stopped),
        "dynamic": not still,
        "max_mean_delta": round(peak, 3),
        "peak_area_pct": round(100 * area, 2),
        "mean_per_sample": [round(d, 3) for d in change.tolist()],
        "late_mean_delta": round(late, 4),
        "check_stop": check_stop,
        "peak_sample": int(change.argmax()),
        "timing_ok": regular,
    }


def main(path):
    folder = Path(path)
    data = json.loads((folder / "run.json").read_text())
    gpu = torch.cuda.get_device_name(0)
    assert "T4" in gpu, gpu
    report = {"gpu": gpu, "traces": {}}
    print(folder.name, gpu, flush=True)
    for name, dev in data["devices"].items():
        print(name, "scenarios", len(dev["checks"]), "errors", len(dev["errors"]), flush=True)
        for t in dev["traces"]:
            r = compare(folder, t)
            report["traces"][t["id"]] = r
            print("ok" if r["ok"] else "FAIL", t["id"],
                  r.get("peak_area_pct"), r.get("late_mean_delta"), flush=True)
    (folder / "pixels.json").write_text(json.dumps(report, indent=2) + "\n")
    failed = [k for k, v in report["traces"].items() if not v["ok"]]
    if failed or data["failures"] or any(d["errors"] for d in data["devices"].values()):
        print("Review", failed, data["failures"], flush=True)
        return 1
    print("ALL OK", len(report["traces"]), flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1]))
