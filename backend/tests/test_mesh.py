import math

from app import mesh as mesh_mod


def test_all_valid():
    payload = {
        "valid": True,
        "x_min": 0, "y_min": 0, "x_dist": 10, "y_dist": 10,
        "points_x": 2, "points_y": 2,
        "mesh": [[0.0, 0.1], [0.2, 0.3]],
    }
    out = mesh_mod.compute_stats(payload)
    s = out["stats"]
    assert s["count"] == 4
    assert s["valid_count"] == 4
    assert math.isclose(s["min"], 0.0)
    assert math.isclose(s["max"], 0.3)
    assert math.isclose(s["range"], 0.3)
    assert math.isclose(s["mean"], 0.15, rel_tol=1e-9)
    # variance of {0, 0.1, 0.2, 0.3} = 0.0125
    assert math.isclose(s["variance"], 0.0125, rel_tol=1e-9)


def test_with_nulls_excluded():
    payload = {
        "mesh": [[None, 0.1], [0.2, None]],
    }
    out = mesh_mod.compute_stats(payload)
    s = out["stats"]
    assert s["count"] == 4
    assert s["valid_count"] == 2
    assert math.isclose(s["min"], 0.1)
    assert math.isclose(s["max"], 0.2)


def test_all_null_gives_none_stats():
    payload = {"mesh": [[None, None], [None, None]]}
    out = mesh_mod.compute_stats(payload)
    s = out["stats"]
    assert s["valid_count"] == 0
    assert s["min"] is None
    assert s["max"] is None
    assert s["variance"] is None


def test_empty_mesh():
    payload = {"mesh": []}
    out = mesh_mod.compute_stats(payload)
    assert out["stats"]["count"] == 0
    assert out["stats"]["valid_count"] == 0


def test_payload_passthrough():
    payload = {
        "valid": True,
        "x_min": 5,
        "mesh": [[1.0]],
    }
    out = mesh_mod.compute_stats(payload)
    assert out["valid"] is True
    assert out["x_min"] == 5
    assert "stats" in out


def test_nan_and_inf_are_ignored():
    payload = {"mesh": [[float("nan"), 0.5], [float("inf"), 0.5]]}
    out = mesh_mod.compute_stats(payload)
    assert out["stats"]["valid_count"] == 2
    assert math.isclose(out["stats"]["min"], 0.5)
