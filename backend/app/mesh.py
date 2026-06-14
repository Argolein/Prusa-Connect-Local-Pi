"""Bed-mesh helpers.

The printer returns a raw 2D height grid with `null` for invalid points.
We compute summary statistics on the backend so the frontend can render
without duplicating numerical logic.
"""

from __future__ import annotations

import math
from typing import Any


def _valid_values(mesh: list[list[float | None]]) -> list[float]:
    vals: list[float] = []
    for row in mesh:
        for v in row:
            if v is None:
                continue
            try:
                f = float(v)
            except (TypeError, ValueError):
                continue
            if math.isnan(f) or math.isinf(f):
                continue
            vals.append(f)
    return vals


def compute_stats(payload: dict) -> dict:
    """Returns the original payload plus a `stats` block.

    `stats` contains: count, valid_count, min, max, range, mean, variance.
    All numeric stats are None if there are no valid values.
    """
    mesh = payload.get("mesh") or []
    rows = len(mesh)
    cols = len(mesh[0]) if rows else 0
    total = rows * cols

    vals = _valid_values(mesh)
    n = len(vals)
    if n == 0:
        stats = {
            "count": total,
            "valid_count": 0,
            "min": None,
            "max": None,
            "range": None,
            "mean": None,
            "variance": None,
        }
    else:
        mn = min(vals)
        mx = max(vals)
        mean = sum(vals) / n
        variance = sum((v - mean) ** 2 for v in vals) / n
        stats = {
            "count": total,
            "valid_count": n,
            "min": mn,
            "max": mx,
            "range": mx - mn,
            "mean": mean,
            "variance": variance,
        }
    out: dict[str, Any] = dict(payload)
    out["stats"] = stats
    return out
