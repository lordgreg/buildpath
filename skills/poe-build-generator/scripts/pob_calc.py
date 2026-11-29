#!/usr/bin/env python3
"""pob_calc.py - PoB share codes and headless PoB metrics for poe-build-generator.

Contract shared by the poe-build-generator scripts:

    output   JSON report written to --out (default: runs/<step>/pob-metrics.json
             for stats, runs/<step>/pob-comparison.json for compare)
    stdout   one summary line plus one line per failed check
    exit     0 ok, 1 missing input or missing tooling, 2 a validation mismatch

Commands:

    decode   url-safe base64 -> zlib -> build XML, with a decoded-size cap
    encode   build XML -> zlib -> url-safe base64
    stats    load the XML in headless PoB (pob_driver.lua) and record metrics
             with provenance: XML hash, PoB commit and manifest, LuaJIT version
    compare  two metrics files -> deltas and a verdict
    batch    check every published build code in a directory; --offline reads
             the XML structure without PoB, otherwise each build is measured

`stats` and `compare` never estimate. Without `luajit`, `lua-utf8` or the PoB
source they stop with a clear message and exit 1; the skill then reports the
build as UNMEASURED. `stats` also validates the run against the step overrides
(class, ascendancy, main skill, supports, passive budget, unresolved ids) so a
run that PoB loaded is not automatically a run that measures the intended build.

Share-code decoding is untrusted input: the decoded size is capped, the result
must be XML, and nothing from the code is ever executed.
"""

from __future__ import annotations

import argparse
import base64
import binascii
import glob
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import xml.etree.ElementTree as ET
import zlib
from datetime import datetime, timezone

DEFAULT_RUN_DIR = "runs/%(step)s"
DEFAULT_MAX_BYTES = 4 * 1024 * 1024  # 4 MiB of decoded XML is far beyond a real build
DEFAULT_TIMEOUT = 180

# Metrics compared by `compare`, with the direction that counts as better.
COMPARABLE = {
    "dps": "higher",
    "combinedDps": "higher",
    "totalDps": "higher",
    "totalDot": "higher",
    "averageHit": "higher",
    "critChance": "higher",
    "critMultiplier": "higher",
    "speed": "higher",
    "life": "higher",
    "energyShield": "higher",
    "ward": "higher",
    "ehp": "higher",
    "physicalMaxHit": "higher",
    "fireResist": "higher",
    "coldResist": "higher",
    "lightningResist": "higher",
    "chaosResist": "higher",
    "manaUnreserved": "higher",
    "manaCost": "lower",
    "minionDps": "higher",
    "minionLife": "higher",
}


def load_json(path):
    try:
        with open(path, "r", encoding="utf-8") as handle:
            return json.load(handle)
    except FileNotFoundError:
        raise SystemExit(f"missing input: {path}") from None
    except (json.JSONDecodeError, ValueError) as exc:
        raise SystemExit(f"{path} is not valid JSON ({exc})") from None


class PobError(Exception):
    """A per-build failure that a batch run can report without aborting."""


def fail(message, code=1):
    print(message, file=sys.stderr)
    raise SystemExit(code)


def sha256_file(path):
    with open(path, "rb") as handle:
        return hashlib.sha256(handle.read()).hexdigest()


# ---------------------------------------------------------------------------
# Share codes
# ---------------------------------------------------------------------------

def decode_code(code, max_bytes=DEFAULT_MAX_BYTES):
    """Decode a PoB share code with a hard cap on the decoded size."""
    compact = re.sub(r"\s+", "", str(code))
    if not compact:
        raise PobError("the share code is empty")
    if not re.fullmatch(r"[A-Za-z0-9\-_+/=]+", compact):
        raise PobError("the share code is not url-safe base64")
    standard = compact.replace("-", "+").replace("_", "/")
    standard += "=" * (-len(standard) % 4)
    try:
        raw = base64.b64decode(standard, validate=True)
    except (binascii.Error, ValueError) as exc:
        raise PobError(f"the share code is not valid base64 ({exc})")

    inflater = zlib.decompressobj()
    try:
        xml = inflater.decompress(raw, max_bytes + 1)
    except zlib.error as exc:
        raise PobError(f"the share code does not inflate ({exc})")
    if len(xml) > max_bytes or inflater.unconsumed_tail:
        raise PobError(f"the decoded build exceeds the {max_bytes} byte cap; refusing to inflate "
             "untrusted input further")
    xml += inflater.flush()
    if len(xml) > max_bytes:
        raise PobError(f"the decoded build exceeds the {max_bytes} byte cap")

    text = xml.decode("utf-8", errors="strict") if isinstance(xml, bytes) else xml
    if not text.lstrip().startswith("<?xml"):
        raise PobError("the decoded bytes are not a PoB XML document")
    return text


def encode_code(xml):
    """Encode build XML the way PoB's export tab does."""
    compressed = zlib.compress(xml.encode("utf-8"), 9)
    return (base64.b64encode(compressed).decode("ascii")
            .replace("+", "-").replace("/", "_").rstrip("="))


# ---------------------------------------------------------------------------
# Tooling discovery
# ---------------------------------------------------------------------------

def find_luajit():
    candidate = os.environ.get("LUAJIT_PATH") or "luajit"
    if os.path.isabs(candidate):
        return candidate if os.path.exists(candidate) else None
    return shutil.which(candidate)


def find_utf8_cpath():
    """LuaJIT cpath for lua-utf8, mirroring scripts/builds/pob/lua-env.mjs."""
    if os.environ.get("LUA_CPATH"):
        return os.environ["LUA_CPATH"]
    bases = ["/nix/store", "/usr/lib/x86_64-linux-gnu", "/usr/lib64",
             "/usr/local/lib", "/usr/lib"]
    for base in bases:
        if not os.path.isdir(base):
            continue
        for entry in sorted(os.listdir(base)):
            if not re.search(r"luautf8|lua-utf8", entry, re.IGNORECASE):
                continue
            directory = os.path.join(base, entry, "lib/lua/5.1")
            if os.path.exists(os.path.join(directory, "lua-utf8.so")):
                return f"{directory}/?.so;;"
            if os.path.isdir(os.path.join(base, entry)) and entry.endswith(".so"):
                return f"{base}/?.so;;"
    return ""


def find_pob_src(explicit=None):
    candidates = [explicit, os.environ.get("POB_SRC")]
    directory = os.getcwd()
    while True:
        candidates.append(os.path.join(directory, ".cache", "pob", "src"))
        parent = os.path.dirname(directory)
        if parent == directory:
            break
        directory = parent
    for candidate in candidates:
        if candidate and os.path.exists(os.path.join(candidate, "HeadlessWrapper.lua")):
            return os.path.abspath(candidate)
    return None


def pob_version(pob_src):
    """(commit, tag/description) for provenance; both optional."""
    commit, version = None, None
    for command in (["git", "-C", pob_src, "rev-parse", "HEAD"],
                    ["git", "-C", pob_src, "describe", "--tags", "--always"]):
        try:
            result = subprocess.run(command, capture_output=True, text=True, timeout=15)
        except (OSError, subprocess.SubprocessError):
            continue
        if result.returncode != 0:
            continue
        value = result.stdout.strip() or None
        if command[-1] == "HEAD":
            commit = value
        else:
            version = value
    return commit, version


def luajit_version(luajit):
    try:
        result = subprocess.run([luajit, "-v"], capture_output=True, text=True, timeout=15)
        return (result.stderr or result.stdout).strip().splitlines()[0]
    except (OSError, subprocess.SubprocessError):
        return None


# ---------------------------------------------------------------------------
# stats
# ---------------------------------------------------------------------------

def run_driver(xml_path, pob_src, luajit, timeout=DEFAULT_TIMEOUT):
    """Run pob_driver.lua and return its RESULT payload."""
    driver = os.path.join(os.path.dirname(os.path.abspath(__file__)), "pob_driver.lua")
    if not os.path.exists(driver):
        raise PobError(f"missing input: {driver}")

    cpath = find_utf8_cpath()
    if not cpath:
        raise PobError("lua-utf8 was not found. Install it (e.g. luajitPackages.luautf8) or set "
             "LUA_CPATH; no values are estimated without it")
    lua_path = os.environ.get(
        "LUA_PATH", "./?.lua;../runtime/lua/?.lua;../runtime/lua/?/init.lua;;")

    env = dict(os.environ)
    env.update({"POB_XML": os.path.abspath(xml_path), "LUA_PATH": lua_path, "LUA_CPATH": cpath})

    try:
        result = subprocess.run([luajit, driver], cwd=pob_src, env=env,
                                capture_output=True, text=True, timeout=timeout)
    except subprocess.TimeoutExpired:
        raise PobError(f"PoB did not finish within {timeout}s; no values are estimated")
    except OSError as exc:
        raise PobError(f"could not run {luajit}: {exc}")

    lines = [line for line in (result.stdout or "").splitlines() if line.startswith("RESULT ")]
    if not lines:
        tail = "\n".join(((result.stdout or "") + (result.stderr or "")).splitlines()[-8:])
        raise PobError("the PoB driver produced no RESULT line:\n" + tail)
    try:
        payload = json.loads(lines[-1][len("RESULT "):])
    except json.JSONDecodeError as exc:
        raise PobError(f"the PoB driver RESULT line is not JSON ({exc})")
    if not payload.get("ok"):
        raise PobError("PoB could not load the build: " + str(payload.get("error")))
    return payload


def check(check_id, ok, description, expected=None, actual=None, measured=True):
    status = ("UNMEASURED" if not measured
              else ("VERIFIED" if ok else "FAILED"))
    return {"id": check_id, "status": status, "description": description,
            "expected": expected, "actual": actual}


def validate_run(payload, overrides, config):
    """Phase 5 validation: does this run measure the build the step intends?"""
    checks = []
    class_name = str(overrides.get("class", "")).strip()
    ascendancy = str(overrides.get("ascendancy", "")).strip()
    main_skill = str(overrides.get("main_skill", "")).strip()
    supports = [str(value).strip() for value in overrides.get("supports", [])]
    level = overrides.get("level")
    budget = overrides.get("max_passives", config.get("max_passives"))
    if budget is None and isinstance(level, (int, float)):
        budget = int(level) - 1 + int(overrides.get("quest_points", 0) or 0)

    if class_name:
        checks.append(check("class", payload.get("class") == class_name,
                            "PoB loaded the intended class",
                            expected=class_name, actual=payload.get("class")))
    else:
        checks.append(check("class", True, "class", measured=False))

    if ascendancy:
        checks.append(check("ascendancy", payload.get("ascendancy") == ascendancy,
                            "PoB loaded the intended ascendancy",
                            expected=ascendancy, actual=payload.get("ascendancy")))
    else:
        checks.append(check("ascendancy", True, "ascendancy", measured=False))

    if main_skill:
        loaded = " ".join(filter(None, [payload.get("mainSkill"),
                                        payload.get("mainGroupLabel")])).lower()
        checks.append(check("main_skill", main_skill.lower() in loaded,
                            "the main skill is the one the step intends",
                            expected=main_skill, actual=payload.get("mainSkill")))
    else:
        checks.append(check("main_skill", True, "main skill", measured=False))

    if supports:
        loaded_supports = {name.lower() for name in payload.get("supports", [])}
        missing = [name for name in supports if name.lower() not in loaded_supports]
        checks.append(check("supports", not missing,
                            "every intended support is socketed",
                            expected=supports, actual=missing))
    else:
        checks.append(check("supports", True, "supports", measured=False))

    if budget is not None:
        checks.append(check("passive_count", payload.get("passiveCount", 0) <= int(budget),
                            "the passive count fits the step budget",
                            expected=f"<= {budget}", actual=payload.get("passiveCount")))
    else:
        checks.append(check("passive_count", True, "passive count", measured=False))

    for key, label in (("unresolvedItems", "item"),
                       ("unresolvedGems", "gem"),
                       ("unresolvedNodes", "passive node")):
        unresolved = payload.get(key) or []
        checks.append(check(f"unresolved_{label.replace(' ', '_')}s", not unresolved,
                            f"PoB resolved every {label}", expected=[], actual=unresolved))
    return checks


def command_stats(args):
    xml_path = os.path.abspath(args.xml)
    if not os.path.exists(xml_path):
        fail(f"missing input: {xml_path}")

    luajit = find_luajit()
    if not luajit:
        fail("luajit was not found. Set LUAJIT_PATH or install LuaJIT; numerical work "
             "stops here and no values are estimated")
    pob_src = find_pob_src(args.pob_src)
    if not pob_src:
        fail("the PoB source was not found. Set POB_SRC to PathOfBuilding/src; numerical "
             "work stops here and no values are estimated")

    try:
        payload = run_driver(xml_path, pob_src, luajit, args.timeout)
    except PobError as exc:
        fail(str(exc))

    overrides, config = {}, {}
    if args.run_dir:
        run_dir = os.path.abspath(args.run_dir % {"step": args.step or ""})
        overrides_path = os.path.join(run_dir, "overrides.json")
        config_path = os.path.join(run_dir, "config.json")
        if os.path.exists(overrides_path):
            overrides = load_json(overrides_path)
        if os.path.exists(config_path):
            config = load_json(config_path)

    checks = validate_run(payload, overrides, config)
    failed = [item for item in checks if item["status"] == "FAILED"]
    unmeasured = [item for item in checks if item["status"] == "UNMEASURED"]

    commit, version = pob_version(pob_src)
    out_path = (os.path.abspath(args.out) if args.out
                else os.path.join(os.path.abspath(args.run_dir % {"step": args.step or ""}),
                                  "pob-metrics.json")
                if args.run_dir else None)
    if not out_path:
        fail("pass --out or --run-dir so the metrics have a home")

    report = {
        "script": "pob_calc.py",
        "command": "stats",
        "step": args.step,
        "ok": not failed,
        "metrics": payload,
        "checks": checks,
        "failed_checks": failed,
        "unmeasured_checks": unmeasured,
        "provenance": {
            "xml": xml_path,
            "xml_sha256": sha256_file(xml_path),
            "xml_bytes": os.path.getsize(xml_path),
            "pob_src": pob_src,
            "pob_commit": commit,
            "pob_version": version,
            "luajit": luajit,
            "luajit_version": luajit_version(luajit),
            "driver_sha256": sha256_file(os.path.join(
                os.path.dirname(os.path.abspath(__file__)), "pob_driver.lua")),
            "measured_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "estimates": False,
        },
    }

    with open(out_path, "w", encoding="utf-8", newline="\n") as handle:
        json.dump(report, handle, indent=2)
        handle.write("\n")

    metrics = payload
    print(f"step {args.step or '-'}: PoB loaded {metrics['class']}/{metrics['ascendancy']} "
          f"level {metrics['level']}, main skill {metrics['mainSkill']}, "
          f"dps {metrics['dps']:.0f} ({metrics['dpsSource']}) -> {out_path}")
    for item in failed:
        print(f"  - {item['id']}: FAILED (expected {item['expected']!r}, "
              f"actual {item['actual']!r})")
    return 2 if failed else 0


# ---------------------------------------------------------------------------
# compare
# ---------------------------------------------------------------------------

def command_compare(args):
    base = load_json(args.base)
    candidate = load_json(args.candidate)
    base_metrics = base.get("metrics", base)
    candidate_metrics = candidate.get("metrics", candidate)

    tolerance = args.tolerance
    deltas, improvements, regressions = {}, [], []
    for key, direction in COMPARABLE.items():
        before = base_metrics.get(key)
        after = candidate_metrics.get(key)
        if not isinstance(before, (int, float)) or not isinstance(after, (int, float)):
            continue
        change = after - before
        percent = (change / before * 100) if before else None
        deltas[key] = {"base": before, "candidate": after, "delta": round(change, 4),
                       "percent": None if percent is None else round(percent, 2)}
        if abs(change) <= tolerance:
            continue
        better = change > 0 if direction == "higher" else change < 0
        entry = {"metric": key, "delta": round(change, 4),
                 "percent": None if percent is None else round(percent, 2)}
        (improvements if better else regressions).append(entry)

    objective = args.objective
    objective_delta = deltas.get(objective, {}).get("delta")
    if objective_delta is None:
        verdict = "unknown"
    elif abs(objective_delta) <= tolerance:
        verdict = "unchanged"
    else:
        better = COMPARABLE.get(objective, "higher") == "higher"
        verdict = "improved" if (objective_delta > 0) == better else "regressed"

    out_path = os.path.abspath(args.out) if args.out else os.path.join(
        os.path.dirname(os.path.abspath(args.candidate)), "pob-comparison.json")

    report = {
        "script": "pob_calc.py",
        "command": "compare",
        "step": args.step,
        "ok": True,
        "objective": objective,
        "verdict": verdict,
        "deltas": deltas,
        "improvements": improvements,
        "regressions": regressions,
        "provenance": {
            "base": os.path.abspath(args.base),
            "base_sha256": sha256_file(args.base),
            "candidate": os.path.abspath(args.candidate),
            "candidate_sha256": sha256_file(args.candidate),
            "tolerance": tolerance,
        },
    }

    with open(out_path, "w", encoding="utf-8", newline="\n") as handle:
        json.dump(report, handle, indent=2)
        handle.write("\n")

    print(f"compare: {verdict} on {objective}"
          + (f" ({objective_delta:+g})" if objective_delta is not None else "")
          + f", {len(improvements)} improvements, {len(regressions)} regressions -> {out_path}")
    for entry in regressions:
        print(f"  - regression: {entry['metric']} {entry['delta']:+g} "
              f"({entry['percent'] if entry['percent'] is not None else 'n/a'}%)")
    return 0


# ---------------------------------------------------------------------------
# main
# ---------------------------------------------------------------------------

def offline_summary(xml, name):
    """Structure-only summary from the decoded XML; no PoB process."""
    try:
        root = ET.fromstring(xml)
    except ET.ParseError as exc:
        raise PobError(f"the decoded XML does not parse ({exc})")
    build = root if root.tag == "Build" else root.find("Build")
    attrs = build.attrib if build is not None else {}
    tree = root.find("Tree")
    specs = root.findall(".//Tree/Spec")
    active = int(tree.get("activeSpec", "1")) if tree is not None else 1
    nodes = []
    if 0 < active <= len(specs):
        nodes = [node for node in specs[active - 1].get("nodes", "").split(",") if node]
    return {
        "ok": True,
        "class": attrs.get("className"),
        "ascendancy": attrs.get("ascendClassName"),
        "level": int(attrs.get("level", 0) or 0),
        "passiveCount": len(nodes),
        "gems": len(root.findall(".//Gem")),
        "items": len(root.findall(".//Item")),
    }


def command_batch(args):
    """Check every .pob code in a directory, offline or through PoB."""
    directory = os.path.abspath(args.dir)
    if not os.path.isdir(directory):
        fail(f"missing input: {directory}")
    files = sorted(glob.glob(os.path.join(directory, "*.pob")))
    if not files:
        fail(f"no .pob files in {directory}")
    if args.limit:
        files = files[:args.limit]

    luajit = pob_src = None
    if not args.offline:
        luajit = find_luajit()
        if not luajit:
            fail("luajit was not found. Set LUAJIT_PATH or install LuaJIT; the batch "
                 "stops here and no values are estimated")
        pob_src = find_pob_src(args.pob_src)
        if not pob_src:
            fail("the PoB source was not found. Set POB_SRC; the batch stops here and no "
                 "values are estimated")

    builds, failures = [], []
    for path in files:
        name = os.path.splitext(os.path.basename(path))[0]
        entry = {"file": os.path.abspath(path), "name": name}
        try:
            with open(path, "r", encoding="utf-8") as handle:
                xml = decode_code(handle.read(), args.max_bytes)
            if args.offline:
                entry.update(offline_summary(xml, name))
            else:
                with tempfile.TemporaryDirectory() as scratch:
                    xml_path = os.path.join(scratch, name + ".xml")
                    with open(xml_path, "w", encoding="utf-8", newline="\n") as handle:
                        handle.write(xml)
                    metrics = run_driver(xml_path, pob_src, luajit, args.timeout)
                entry.update({
                    "ok": True,
                    "class": metrics.get("class"),
                    "ascendancy": metrics.get("ascendancy"),
                    "ascendancySource": metrics.get("ascendancySource"),
                    "ascendancyNodes": metrics.get("ascendancyNodes"),
                    "level": metrics.get("level"),
                    "mainSkill": metrics.get("mainSkill"),
                    "passiveCount": metrics.get("passiveCount"),
                    "dps": metrics.get("dps"),
                    "dpsSource": metrics.get("dpsSource"),
                    "life": metrics.get("life"),
                    "energyShield": metrics.get("energyShield"),
                    "unresolvedItems": metrics.get("unresolvedItems"),
                    "unresolvedGems": metrics.get("unresolvedGems"),
                    "unresolvedNodes": metrics.get("unresolvedNodes"),
                })
                if any(metrics.get(key) for key in
                       ("unresolvedItems", "unresolvedGems", "unresolvedNodes")):
                    entry["ok"] = False
                    entry["error"] = "PoB left ids unresolved"
        except PobError as exc:
            entry.update({"ok": False, "error": str(exc)})
        builds.append(entry)
        if not entry.get("ok"):
            failures.append({"name": name, "error": entry.get("error")})

    report = {
        "script": "pob_calc.py",
        "command": "batch",
        "ok": not failures,
        "mode": "offline" if args.offline else "pob",
        "directory": directory,
        "counts": {"builds": len(builds), "ok": len(builds) - len(failures),
                   "failed": len(failures)},
        "builds": builds,
        "failures": failures,
        "provenance": {
            "pob_src": pob_src,
            "estimates": False,
            "decoded_size_cap": args.max_bytes,
        },
    }

    out_path = os.path.abspath(args.out) if args.out else os.path.join(
        directory, "..", "..", ".cache", "pob-batch", "report.json")
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    with open(out_path, "w", encoding="utf-8", newline="\n") as handle:
        json.dump(report, handle, indent=2)
        handle.write("\n")

    print(f"batch ({report['mode']}): {report['counts']['ok']}/{len(builds)} builds ok -> "
          f"{out_path}")
    for failure in failures:
        print(f"  - {failure['name']}: {failure['error']}")
    return 0 if not failures else 2


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("command",
                        choices=("decode", "encode", "stats", "compare", "batch"),
                        help="what to do")
    parser.add_argument("--step", default=None, help="step id, e.g. 5")
    parser.add_argument("--run-dir", default=None,
                        help="step run directory (default for stats: runs/<step>)")
    parser.add_argument("--out", default=None, help="output path")
    parser.add_argument("--code", default=None, help="share code (decode)")
    parser.add_argument("--code-file", default=None, help="file holding a share code (decode)")
    parser.add_argument("--xml", default=None, help="build XML (encode, stats)")
    parser.add_argument("--pob-src", default=None, help="PathOfBuilding src/ (default: POB_SRC)")
    parser.add_argument("--timeout", type=int, default=DEFAULT_TIMEOUT,
                        help=f"PoB timeout in seconds (default: {DEFAULT_TIMEOUT})")
    parser.add_argument("--max-bytes", type=int, default=DEFAULT_MAX_BYTES,
                        help=f"decoded size cap in bytes (default: {DEFAULT_MAX_BYTES})")
    parser.add_argument("--base", default=None, help="baseline metrics JSON (compare)")
    parser.add_argument("--candidate", default=None, help="candidate metrics JSON (compare)")
    parser.add_argument("--objective", default="dps",
                        help="metric the verdict follows (default: dps)")
    parser.add_argument("--tolerance", type=float, default=0.0,
                        help="absolute change treated as noise (default: 0)")
    parser.add_argument("--dir", default="public/builds",
                        help="directory of .pob codes for batch (default: public/builds)")
    parser.add_argument("--offline", action="store_true",
                        help="batch: read the XML structure without running PoB")
    parser.add_argument("--limit", type=int, default=None,
                        help="batch: only check the first N codes")
    args = parser.parse_args(argv)

    if args.command in ("stats", "compare") and args.run_dir is None and args.step:
        args.run_dir = DEFAULT_RUN_DIR

    if args.command == "decode":
        code = args.code
        if args.code_file:
            if not os.path.exists(args.code_file):
                fail(f"missing input: {args.code_file}")
            with open(args.code_file, "r", encoding="utf-8") as handle:
                code = handle.read()
        if not code:
            fail("pass --code or --code-file")
        if not args.out:
            fail("pass --out for the decoded XML")
        try:
            xml = decode_code(code, args.max_bytes)
        except PobError as exc:
            fail(str(exc))
        with open(args.out, "w", encoding="utf-8", newline="\n") as handle:
            handle.write(xml)
        print(f"decoded {len(xml)} bytes of XML -> {args.out}")
        return 0

    if args.command == "encode":
        if not args.xml:
            fail("pass --xml")
        if not os.path.exists(args.xml):
            fail(f"missing input: {args.xml}")
        if not args.out:
            fail("pass --out for the share code")
        with open(args.xml, "r", encoding="utf-8") as handle:
            xml = handle.read()
        if not xml.lstrip().startswith("<?xml"):
            fail(f"{args.xml} is not a PoB XML document")
        code = encode_code(xml)
        with open(args.out, "w", encoding="utf-8", newline="\n") as handle:
            handle.write(code + "\n")
        print(f"encoded {len(xml)} bytes of XML -> {args.out}")
        return 0

    if args.command == "stats":
        if not args.xml:
            fail("pass --xml")
        return command_stats(args)

    if args.command == "batch":
        return command_batch(args)

    if args.command == "compare":
        for path in (args.base, args.candidate):
            if not path:
                fail("pass --base and --candidate")
            if not os.path.exists(path):
                fail(f"missing input: {path}")
        return command_compare(args)

    return 0


if __name__ == "__main__":
    sys.exit(main())
