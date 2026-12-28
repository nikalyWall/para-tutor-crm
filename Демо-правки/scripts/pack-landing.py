"""Portable offline preview. Contains no server configuration or CRM data."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
html = (root / "outputs/Пара — лендинг.html").read_text()
assert html.count("../public/landing/") == 1
archive = root / "outputs/Пара — демо с видео.zip"
with ZipFile(archive, "w") as out:
    out.writestr("Пара — лендинг.html", html.replace("../public/landing/", "./Фильм/"), compress_type=ZIP_DEFLATED)
    for name in ("lesson.jpg", "lesson.mp4"):
        out.write(root / "public/landing" / name, "Фильм/" + name)
with ZipFile(archive) as check:
    assert check.testzip() is None
    print(archive.name, archive.stat().st_size, check.namelist())
