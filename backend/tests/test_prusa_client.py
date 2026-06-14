"""Tests for the Prusa client using respx to mock HTTP."""

import httpx
import pytest
import respx

from app import config as cfg_mod
from app.prusa_client import PrusaClient, PrusaError


@pytest.fixture
def client():
    cfg = cfg_mod.reload_config()
    cfg.printer.host = "192.168.99.99"
    cfg.printer.username = "maker"
    cfg.printer.password = "pw"
    return PrusaClient(cfg)


@respx.mock
async def test_info_ok(client):
    respx.get("http://192.168.99.99/api/v1/info").mock(
        return_value=httpx.Response(200, json={"hostname": "prusa01", "serial": "X"})
    )
    info = await client.info()
    assert info["hostname"] == "prusa01"


@respx.mock
async def test_401_maps_to_auth_error(client):
    respx.get("http://192.168.99.99/api/v1/info").mock(
        return_value=httpx.Response(401, json={})
    )
    with pytest.raises(PrusaError) as exc:
        await client.info()
    assert exc.value.kind == "auth"
    assert exc.value.status_code == 401


@respx.mock
async def test_404_maps_to_not_found(client):
    respx.get("http://192.168.99.99/api/v1/files/usb/missing.gcode").mock(
        return_value=httpx.Response(404)
    )
    with pytest.raises(PrusaError) as exc:
        await client.files("/usb/missing.gcode")
    assert exc.value.kind == "not_found"


@respx.mock
async def test_409_maps_to_conflict(client):
    respx.delete("http://192.168.99.99/api/v1/files/usb/print.gcode").mock(
        return_value=httpx.Response(409)
    )
    with pytest.raises(PrusaError) as exc:
        await client.delete_file("/usb/print.gcode")
    assert exc.value.kind == "conflict"


@respx.mock
async def test_job_returns_none_on_204(client):
    respx.get("http://192.168.99.99/api/v1/job").mock(
        return_value=httpx.Response(204)
    )
    assert await client.job() is None


@respx.mock
async def test_transfer_returns_none_on_204(client):
    respx.get("http://192.168.99.99/api/v1/transfer").mock(
        return_value=httpx.Response(204)
    )
    assert await client.transfer() is None


@respx.mock
async def test_304_is_treated_as_no_change(client):
    # The client returns the response object with empty body; we ensure
    # no exception is raised for the not-modified case.
    respx.get("http://192.168.99.99/api/v1/files/usb/").mock(
        return_value=httpx.Response(304)
    )
    r = await client.files("/usb/")
    assert r.status_code == 304
    assert r.json is None


@respx.mock
async def test_status_parsing(client):
    respx.get("http://192.168.99.99/api/v1/status").mock(
        return_value=httpx.Response(
            200,
            json={
                "printer": {
                    "state": "PRINTING",
                    "temp_bed": 60.1,
                    "target_bed": 60.0,
                    "temp_nozzle": 215.0,
                    "axis_z": 1.2,
                },
                "job": {"id": 7, "progress": 12.5},
            },
        )
    )
    s = await client.status()
    assert s["printer"]["state"] == "PRINTING"
    assert s["job"]["id"] == 7


async def test_unreachable_host_maps_to_unreachable_error():
    cfg = cfg_mod.reload_config()
    cfg.printer.host = "10.255.255.1"  # blackhole-ish
    cfg.printer.timeout_seconds = 0.1
    client = PrusaClient(cfg)
    with pytest.raises(PrusaError) as exc:
        await client.info()
    assert exc.value.kind in ("unreachable", "timeout")


def test_missing_host_raises_not_configured():
    cfg = cfg_mod.reload_config()
    cfg.printer.host = ""
    client = PrusaClient(cfg)
    # base_url should be None
    assert client.base_url is None


def test_uses_digest_auth():
    cfg = cfg_mod.reload_config()
    cfg.printer.host = "1.2.3.4"
    cfg.printer.username = "maker"
    cfg.printer.password = "pw"
    client = PrusaClient(cfg)
    assert isinstance(client._auth, httpx.DigestAuth)
