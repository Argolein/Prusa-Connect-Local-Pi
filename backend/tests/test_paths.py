from app.prusa_client import _normalize_printer_path


def test_empty_path_is_empty():
    assert _normalize_printer_path("") == ""


def test_adds_leading_slash():
    assert _normalize_printer_path("usb/test.gcode") == "/usb/test.gcode"


def test_keeps_leading_slash():
    assert _normalize_printer_path("/usb/test.gcode") == "/usb/test.gcode"


def test_encodes_spaces_and_special_chars():
    assert _normalize_printer_path("/usb/My File.gcode") == "/usb/My%20File.gcode"
    assert (
        _normalize_printer_path("/usb/Subfolder #1/x.gcode")
        == "/usb/Subfolder%20%231/x.gcode"
    )


def test_does_not_collapse_separators():
    # Each segment is encoded; separators remain.
    out = _normalize_printer_path("/usb/a/b/c.gcode")
    assert out == "/usb/a/b/c.gcode"


def test_encodes_each_segment_independently():
    # Slash inside a name would be impossible at the FS level; we treat
    # '/' as a separator and do not encode it.
    out = _normalize_printer_path("/usb/dir/foo bar.gcode")
    assert out == "/usb/dir/foo%20bar.gcode"
