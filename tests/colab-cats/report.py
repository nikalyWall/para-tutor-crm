"""Build a self-contained, offline report from the Colab Chrome captures."""
import json
import sys
from base64 import b64encode
from html import escape
from pathlib import Path
from string import Template

HERE = Path(__file__).resolve().parent
SCENES = [
    ("curious-again", "Поиск", "Котёнок с лупой снова двигается после очистки и повторного поиска."),
    ("offline", "Нет связи", "Пока нет сети, форма остаётся открытой. Кнопка повтора доступна."),
    ("restored", "Связь вернулась", "После загрузки данных появляется котёнок с поднятой лапой. Ввод сохраняется."),
    ("form-offline", "В форме", "В открытой форме репетитора предупреждение появляется рядом с полями."),
    ("offline-page", "Без интернета", "После перезагрузки без сети браузер открывает сохранённую страницу с кнопкой повтора."),
    ("finished", "Пробный день", "Котёнок встречает репетитора после четырёх выполненных шагов в автономном кабинете."),
    ("entrance", "Вход", "Котёнка с рюкзаком можно остановить и снова запустить. Кнопка реагирует на нажатие и касание."),
]
ORDER = ["compact", "android", "phone", "large", "landscape", "laptop", "desktop"]


def image(file, alt, cls=""):
    mime = {".png": "png", ".jpg": "jpeg", ".svg": "svg+xml"}[file.suffix]
    data = b64encode(file.read_bytes()).decode("ascii")
    return f'<img class="{cls}" alt="{escape(alt)}" src="data:image/{mime};base64,{data}">'


def font_face(font_dir, subset, ranges):
    file = font_dir / "files" / f"manrope-{subset}-wght-normal.woff2"
    data = b64encode(file.read_bytes()).decode("ascii")
    return (
        "@font-face{font-family:Manrope;font-weight:200 800;font-display:swap;"
        f"src:url(data:font/woff2;base64,{data}) format('woff2');unicode-range:{ranges}}}"
    )


def build(folder, output):
    def read(name):
        return json.loads((folder / f"{name}.json").read_text())

    run = read("run")
    devices = run["devices"]
    pixels = read("pixels")
    traces = pixels["traces"]
    network = read("network")
    rotation = read("rotate")
    assert set(ORDER) == set(devices) and not run["failures"]
    assert all(not d["errors"] for d in devices.values())
    assert len(network) == 60 and len(rotation) == 15
    assert all(t["ok"] for t in network + rotation)
    assert set(traces) == {t["id"] for d in devices.values() for t in d["traces"]}
    assert all(t["ok"] for t in traces.values())
    rows, controls, panels = [], [], []
    for key in ORDER:
        d = devices[key]
        checks = set(d["checks"])
        expected = {"search", "network", "pwa", "draft", "walk", "practice"}
        if key in ("phone", "laptop"):
            expected |= {"student", "missing-file"}
        assert checks == expected
        labels = {t["label"] for t in d["traces"]}
        assert {"curious", "curious-again", "offline", "restored"} <= labels
        if key in ("phone", "laptop"):
            assert {"practice-search-again", "finished", "walk-paused", "offline-again",
                    "restored-again", "fallback-form", "fallback-page"} <= labels
        size = f"{d['width']} × {d['height']}"
        mode = "Касание" if d["touch"] else "Мышь"
        count = len(checks)
        score = len(d["traces"])
        rows.append(f"<tr><th scope='row'>{size}</th><td>{mode}</td>"
                    f"<td>{count} из {count}</td><td>{score} из {score}</td></tr>")
    for index, (tag, title, caption) in enumerate(SCENES):
        key = f"panel-{tag}"
        pressed, hidden = ("true", "") if index == 0 else ("false", "hidden")
        controls.append(f'<button type="button" aria-controls="{key}" aria-pressed="{pressed}">{title}</button>')
        phone = image(folder / f"phone-{tag}.jpg", title + " на телефоне")
        laptop = image(folder / f"laptop-{tag}.jpg", title + " на ноутбуке")
        panels.append(f"""
        <article class="panel" id="{key}" {hidden}>
          <p>{caption}</p>
          <div class="pair">
            <figure><figcaption>Телефон · 390 × 844</figcaption><button class="zoom" type="button">{phone}</button></figure>
            <figure><figcaption>Ноутбук · 1366 × 768</figcaption><button class="zoom" type="button">{laptop}</button></figure>
          </div>
        </article>""")
    record = next(t for t in devices["phone"]["traces"] if t["label"] == "curious-again")
    peak = traces[record["id"]]["peak_sample"]
    samples = []
    for i, label in [(0, "Начало"), (peak, "Движение"), (len(record["ms"])-1, "После остановки")]:
        stamp = f'{record["ms"][i]/1000:.2f}'.replace(".", ",") + " с"
        photo = image(folder / f"{record['id']}-{i}.png", label)
        samples.append(f"<figure>{photo}<figcaption>{stamp}</figcaption></figure>")
    root = HERE.parents[1]
    fonts = root / "node_modules/@fontsource-variable/manrope"
    result = Template((HERE / "template.html").read_text()).substitute(
        mark=image(root / "public/mark.svg", ""),
        fonts=font_face(fonts, "latin", "U+0000-024F,U+2000-206F") +
              font_face(fonts, "cyrillic", "U+0400-052F,U+20BD"),
        license=(fonts / "LICENSE").read_text().replace("--", "–"),
        controls="\n".join(controls), panels="\n".join(panels),
        checks=sum(len(d["checks"]) for d in devices.values()), series=len(traces),
        captures=sum(len(t["ms"]) for d in devices.values() for t in d["traces"]),
        still=sum(not r["dynamic"] for r in traces.values()),
        rows="\n".join(rows), samples="\n".join(samples),
        landscape=image(folder / "landscape-entrance.jpg", "Котёнок и пауза в горизонтальном режиме"),
        chrome=escape(run["chrome"]), gpu=escape(pixels["gpu"]),
        network=len(network), rotation=len(rotation),
    )
    output.parent.mkdir(exist_ok=True, parents=True)
    output.write_text(result)
    print("Report", output.name, output.stat().st_size, "bytes")


if __name__ == "__main__":
    build(Path(sys.argv[1]), Path(sys.argv[2]))
