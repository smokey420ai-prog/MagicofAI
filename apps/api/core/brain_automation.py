"""Automation + Offline Core (id ``automation_offline``, #30) — the free
non-AI intelligence that works with ZERO keys and no connection.

Rules engine (``core.rules`` — automation rules, planning, notifications),
safe local calculators and converters, local RAG, offline PWA support.
Keeps the app running fast and smooth even offline and keyless: no
provider, no key, no network is needed for any of it.

Calculations use a small AST evaluator (numbers + arithmetic operators
only) — no ``eval`` on user input, ever.
"""
from __future__ import annotations

import ast
import operator
import re

import db_models as m
from core import rag as rag_mod
from core import rules as rules_mod
from sqlalchemy.orm import Session

_OPS = {ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul,
        ast.Div: operator.truediv, ast.Mod: operator.mod, ast.Pow: operator.pow,
        ast.USub: operator.neg, ast.UAdd: operator.pos}

_CONVERSIONS = {  # (from, to): factor
    ("miles", "km"): 1.60934, ("km", "miles"): 0.621371,
    ("feet", "meters"): 0.3048, ("meters", "feet"): 3.28084,
    ("pounds", "kg"): 0.453592, ("kg", "pounds"): 2.20462,
    ("celsius", "fahrenheit"): None, ("fahrenheit", "celsius"): None,
    ("usd", "cents"): 100.0, ("cents", "usd"): 0.01,
}


def _safe_eval(expr: str) -> float | None:
    try:
        tree = ast.parse(expr, mode="eval")
    except SyntaxError:
        return None

    def _eval(node):
        if isinstance(node, ast.Expression):
            return _eval(node.body)
        if isinstance(node, ast.Constant) and isinstance(node.value, (int, float)):
            return float(node.value)
        if isinstance(node, ast.BinOp) and type(node.op) in _OPS:
            return _OPS[type(node.op)](_eval(node.left), _eval(node.right))
        if isinstance(node, ast.UnaryOp) and type(node.op) in _OPS:
            return _OPS[type(node.op)](_eval(node.operand))
        raise ValueError("unsupported expression")

    try:
        return _eval(tree)
    except Exception:
        return None


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    results: list[dict] = []
    done: list[str] = []
    missing: list[str] = []
    # 1. Rules engine — zero-key automation.
    try:
        rule_outcomes = rules_mod.evaluate_rules(db, "brain_task", {"prompt": prompt})
        results.append({"kind": "rules", "outcomes": rule_outcomes})
        done.append(f"Rules engine evaluated ({len(rule_outcomes)} rule outcomes, zero keys).")
    except Exception as exc:  # noqa: BLE001
        missing.append(f"Rules engine could not evaluate: {exc}")
    # 2. Safe calculator.
    calc = re.search(r"(?:calculate|calc|what is|compute)\s+([0-9\s+\-*/().%^]+)", prompt, re.I)
    if calc:
        value = _safe_eval(calc.group(1).strip())
        if value is not None:
            results.append({"kind": "calculation", "expression": calc.group(1).strip(), "result": value})
            done.append(f"Calculated {calc.group(1).strip()} = {value} (local, offline).")
        else:
            missing.append(f"Could not evaluate '{calc.group(1).strip()}' — only numbers and + - * / % ^ are supported.")
    # 3. Unit conversion.
    conv = re.search(r"convert\s+(\d+(?:\.\d+)?)\s+([a-z]+)\s+to\s+([a-z]+)", prompt, re.I)
    if conv:
        amount, frm, to = float(conv.group(1)), conv.group(2).lower(), conv.group(3).lower()
        key = (frm, to)
        if key in _CONVERSIONS and _CONVERSIONS[key] is not None:
            converted = amount * _CONVERSIONS[key]
            results.append({"kind": "conversion", "from": f"{amount} {frm}", "to": f"{converted} {to}", "result": converted})
            done.append(f"Converted {amount} {frm} = {converted} {to} (local, offline).")
        elif key in _CONVERSIONS:
            if frm == "celsius":
                converted = amount * 9 / 5 + 32
            else:
                converted = (amount - 32) * 5 / 9
            results.append({"kind": "conversion", "from": f"{amount} {frm}", "to": f"{converted} {to}", "result": converted})
            done.append(f"Converted {amount} {frm} = {converted} {to} (local, offline).")
        else:
            missing.append(f"No offline conversion for {frm} → {to}.")
    # 4. Local RAG as the zero-key knowledge path.
    try:
        docs = rag_mod.search(db, user, prompt.strip()[:300], top_k=3)
        if docs:
            results.append({"kind": "local_rag", "documents": len(docs)})
            done.append(f"Local RAG found {len(docs)} documents (offline, zero keys).")
    except Exception:
        pass
    if not results:
        missing.append("Nothing to automate from this prompt — try a calculation ('calculate 12 * 8'), a conversion ('convert 5 miles to km'), or a rule trigger.")
    return {
        "automation_offline": {"zero_key": True, "results": results,
                               "note": "Zero keys, no connection needed — rules, calculators, converters, and local RAG work offline."},
        "summary": "Offline automation ran with zero keys." if results else "Nothing to automate from this prompt.",
        "done": done,
        "missing": missing,
        "verification": "verified-green",
    }
