from app import config as cfg_mod
from app import paths


def test_load_falls_back_to_example_when_no_user_config():
    cfg = cfg_mod.reload_config()
    # Example file has port 8082
    assert cfg.server.port == 8082
    assert cfg.printer.username == "maker"


def test_public_dict_hides_password():
    cfg = cfg_mod.reload_config()
    cfg.printer.password = "secret-do-not-leak"
    pub = cfg.public_dict()
    assert "password" not in pub["printer"]
    assert pub["printer"]["has_password"] is True
    assert "secret-do-not-leak" not in str(pub)


def test_save_and_reload_persists(tmp_path, monkeypatch):
    cfg = cfg_mod.reload_config()
    cfg.printer.host = "10.0.0.99"
    cfg.printer.password = "pw"
    cfg.camera.url = "rtsp://10.0.0.99/live"
    cfg_mod.save_config(cfg)

    assert paths.config_path().exists()
    cfg2 = cfg_mod.reload_config()
    assert cfg2.printer.host == "10.0.0.99"
    assert cfg2.printer.password == "pw"
    assert cfg2.camera.url == "rtsp://10.0.0.99/live"
