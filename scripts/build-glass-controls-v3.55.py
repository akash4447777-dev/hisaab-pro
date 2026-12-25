#!/usr/bin/env python3
"""Build v3.55 from immutable v3.54 with theme-aware glass styling for controls."""
from pathlib import Path
import argparse
import hashlib

ROOT = Path(__file__).resolve().parent.parent
BASE = ROOT / "Hisaab-Pro-v3.54.html"
ARCHIVE = ROOT / "Hisaab-Pro-v3.55.html"
CANONICAL = ROOT / "hisaab_v3.html"
BASE_SHA = "f3526514588bc7b1693346d3c2f91d9226e91b3e3043876fb863faaa328329d1"
CSS_ANCHOR = "/* v3.53 more visible interaction motion END */"
CSS = r'''/* v3.55 theme-aware glass surfaces · same controls, layout and actions */
:root {
  --glass-bar: color-mix(in srgb,var(--surface) 78%,transparent);
  --glass-panel: color-mix(in srgb,var(--surface) 91%,transparent);
  --glass-control: color-mix(in srgb,var(--surface) 84%,transparent);
  --glass-rail: color-mix(in srgb,var(--surface-3) 74%,transparent);
  --glass-edge: color-mix(in srgb,var(--line) 82%,transparent);
  --glass-reflect: rgba(255,255,255,.62);
  --glass-reflect-soft: rgba(255,255,255,.25);
  --glass-shadow: rgba(34,48,76,.16);
}
html[data-theme="dark"] {
  --glass-bar: color-mix(in srgb,var(--surface) 83%,transparent);
  --glass-panel: color-mix(in srgb,var(--surface) 94%,transparent);
  --glass-control: color-mix(in srgb,var(--surface) 89%,transparent);
  --glass-rail: color-mix(in srgb,var(--surface-3) 78%,transparent);
  --glass-edge: color-mix(in srgb,#c7d2fe 16%,transparent);
  --glass-reflect: rgba(255,255,255,.15);
  --glass-reflect-soft: rgba(255,255,255,.07);
  --glass-shadow: rgba(0,0,0,.42);
}

/* The app chrome and floating menus use real backdrop blur with a soft specular edge. */
.sidebar,.topbar,.drawer,.modal,.cmdk-box,.modal-f,.att-filterbar,
.mp,.gsearch,.seg,.att-tabs,.att-mode,.att-period {
  -webkit-backdrop-filter: blur(18px) saturate(150%);
  backdrop-filter: blur(18px) saturate(150%);
}
.sidebar {
  background: linear-gradient(145deg,var(--glass-reflect),transparent 60%),var(--glass-bar);
  border-right-color: var(--glass-edge);
  box-shadow: inset -1px 0 0 var(--glass-edge),12px 0 30px -28px var(--glass-shadow);
}
.topbar {
  background: linear-gradient(115deg,var(--glass-reflect),transparent 68%),var(--glass-bar);
  border-bottom-color: var(--glass-edge);
  box-shadow: inset 0 1px 0 var(--glass-reflect),0 8px 24px -24px var(--glass-shadow);
}
.drawer,.modal,.cmdk-box {
  background: linear-gradient(145deg,var(--glass-reflect),transparent 62%),var(--glass-panel);
  border-color: var(--glass-edge);
  box-shadow: var(--shadow-3),inset 0 1px 0 var(--glass-reflect);
}
.overlay,.cmdk {
  -webkit-backdrop-filter: blur(8px) saturate(115%);
  backdrop-filter: blur(8px) saturate(115%);
}

/* Headers and footers read as slim translucent bars without moving their contents. */
.card-h,.att-panel-head,.att-pager,.drawer-head,.modal-h,.modal-f,.ct-dayhead {
  background-image: linear-gradient(135deg,var(--glass-reflect-soft),transparent 82%);
  border-color: var(--glass-edge);
}
.card-h,.att-panel-head,.att-pager,.drawer-head,.modal-h,.ct-dayhead {
  background-color: var(--glass-panel);
}
.modal-f {
  background: linear-gradient(180deg,var(--glass-reflect-soft),transparent 92%),var(--glass-panel);
}
.att-filterbar {
  background: linear-gradient(145deg,var(--glass-reflect-soft),transparent 74%),var(--glass-panel);
  border-color: var(--glass-edge);
  box-shadow: var(--shadow-1),inset 0 1px 0 var(--glass-reflect);
}

/* Toolbars, search and segmented-control rails share a quieter glass tint. */
.mp,.gsearch {
  background: linear-gradient(145deg,var(--glass-reflect),transparent 76%),var(--glass-control);
  border-color: var(--glass-edge);
  box-shadow: inset 0 1px 0 var(--glass-reflect),var(--shadow-1);
}
.seg,.att-tabs,.att-mode,.att-period {
  background: linear-gradient(145deg,var(--glass-reflect-soft),transparent 82%),var(--glass-rail);
  border-color: var(--glass-edge);
  box-shadow: inset 0 1px 0 var(--glass-reflect),var(--shadow-1);
}
.mp button:hover {
  background: linear-gradient(145deg,var(--glass-reflect),transparent 82%),var(--glass-panel);
  box-shadow: inset 0 1px 0 var(--glass-reflect);
}

/* Existing standard buttons gain an illuminated edge and a translucent surface. */
.btn:not(.primary):not(.danger):not(.ok):not(.ghost),.iconbtn,
.att-tap button,.ct-tplCard,.adv-item .a-del,.ct-row .del,.modal-h .x {
  background: linear-gradient(145deg,var(--glass-reflect),transparent 76%),var(--glass-control);
  border-color: var(--glass-edge);
  box-shadow: inset 0 1px 0 var(--glass-reflect),0 2px 8px -6px var(--glass-shadow),var(--shadow-1);
  -webkit-backdrop-filter: blur(11px) saturate(145%);
  backdrop-filter: blur(11px) saturate(145%);
}
.btn:not(.primary):not(.danger):not(.ok):not(.ghost):not(:disabled):hover {
  background: linear-gradient(145deg,var(--glass-reflect),transparent 68%),var(--glass-panel);
  border-color: color-mix(in srgb,var(--primary) 38%,var(--glass-edge));
  box-shadow: 0 10px 22px -12px color-mix(in srgb,var(--primary) 62%,transparent),
    inset 0 1px 0 var(--glass-reflect),var(--shadow-1);
}
.btn.primary:not(:disabled) {
  background-image: linear-gradient(145deg,rgba(255,255,255,.32),rgba(255,255,255,0) 54%),var(--grad);
  box-shadow: 0 10px 22px -12px rgba(99,102,241,.95),
    inset 0 1px 0 rgba(255,255,255,.52),inset 0 -1px 0 rgba(37,28,115,.2);
}
.btn.danger:not(:disabled),.btn.ok:not(:disabled) {
  background-image: linear-gradient(145deg,var(--glass-reflect),transparent 76%);
  box-shadow: inset 0 1px 0 var(--glass-reflect),var(--shadow-1);
}
.btn.danger:not(:disabled) {
  background-color: color-mix(in srgb,var(--bad-soft) 90%,transparent);
  border-color: color-mix(in srgb,var(--bad) 28%,var(--glass-edge));
}
.btn.ok:not(:disabled) {
  background-color: color-mix(in srgb,var(--ok-soft) 90%,transparent);
  border-color: color-mix(in srgb,var(--ok) 28%,var(--glass-edge));
}
.btn.danger:not(:disabled):hover { border-color: color-mix(in srgb,var(--bad) 52%,var(--glass-edge)); }
.btn.ok:not(:disabled):hover { border-color: color-mix(in srgb,var(--ok) 48%,var(--glass-edge)); }
.btn.ghost:not(:disabled):hover {
  background: linear-gradient(145deg,var(--glass-reflect),transparent 76%),var(--glass-control);
  border-color: var(--glass-edge);
  box-shadow: inset 0 1px 0 var(--glass-reflect),var(--shadow-1);
  -webkit-backdrop-filter: blur(11px) saturate(145%);
  backdrop-filter: blur(11px) saturate(145%);
}
.iconbtn:not(:disabled):hover {
  border-color: color-mix(in srgb,var(--primary) 38%,var(--glass-edge));
  box-shadow: 0 10px 22px -12px color-mix(in srgb,var(--primary) 50%,transparent),
    inset 0 1px 0 var(--glass-reflect),var(--shadow-1);
}
.nav button.active {
  background: linear-gradient(145deg,var(--glass-reflect),transparent 78%),
    color-mix(in srgb,var(--primary-soft) 86%,transparent);
  box-shadow: inset 0 1px 0 var(--glass-reflect),0 6px 16px -13px var(--glass-shadow);
}
.seg button.on,.att-tabs button[aria-selected="true"],.att-mode button[aria-pressed="true"] {
  background: linear-gradient(145deg,var(--glass-reflect),transparent 82%),var(--glass-panel);
  box-shadow: inset 0 1px 0 var(--glass-reflect),0 3px 10px -7px var(--glass-shadow),var(--shadow-1);
}
.att-period button.on {
  background: linear-gradient(145deg,var(--glass-reflect),transparent 82%),
    color-mix(in srgb,var(--primary-soft) 88%,transparent);
  box-shadow: inset 0 1px 0 var(--glass-reflect),0 2px 7px -5px var(--glass-shadow);
}
.att-tap button.on {
  background: linear-gradient(145deg,var(--glass-reflect),transparent 78%),
    color-mix(in srgb,var(--primary-soft) 88%,transparent);
  box-shadow: inset 0 1px 0 var(--glass-reflect),0 0 0 2px color-mix(in srgb,var(--primary) 16%,transparent);
}
.att-cal-cell {
  background: linear-gradient(145deg,var(--glass-reflect-soft),transparent 74%),var(--glass-panel);
}
.att-cal-cell:hover {
  background: linear-gradient(145deg,var(--glass-reflect),transparent 72%),var(--glass-rail);
}
.ct-tplCard.on { box-shadow: inset 0 1px 0 var(--glass-reflect),0 0 0 3px var(--primary-soft); }

/* Command palette and drawer content keep contrast while feeling like floating glass. */
.cmdk-item.on,.cmdk-item:hover {
  background: linear-gradient(145deg,var(--glass-reflect),transparent 80%),
    color-mix(in srgb,var(--primary-soft) 88%,transparent);
  box-shadow: inset 0 1px 0 var(--glass-reflect),
    inset 3px 0 0 color-mix(in srgb,var(--primary) 70%,transparent);
}
.hae-hide-snow {
  box-shadow: inset 0 1px 0 rgba(255,255,255,.22),0 3px 12px rgba(0,0,0,.24);
}

/* Older browsers keep the same sheen on opaque surfaces; no-blur devices stay readable. */
@supports not (backdrop-filter: blur(1px)) and not (-webkit-backdrop-filter: blur(1px)) {
  :root,html[data-theme="dark"] {
    --glass-bar: var(--surface);
    --glass-panel: var(--surface);
    --glass-control: var(--surface);
    --glass-rail: var(--surface-3);
  }
}
@media (prefers-reduced-transparency: reduce) {
  :root,html[data-theme="dark"] {
    --glass-bar: var(--surface);
    --glass-panel: var(--surface);
    --glass-control: var(--surface);
    --glass-rail: var(--surface-3);
  }
  .sidebar,.topbar,.drawer,.modal,.cmdk-box,.modal-f,.att-filterbar,
  .mp,.gsearch,.seg,.att-tabs,.att-mode,.att-period,.btn,.iconbtn,
  .att-tap button,.ct-tplCard,.adv-item .a-del,.ct-row .del,.modal-h .x {
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }
}
@media print {
  .sidebar,.topbar,.drawer,.modal,.cmdk-box,.modal-f,.att-filterbar,
  .mp,.gsearch,.seg,.att-tabs,.att-mode,.att-period,.btn,.iconbtn,
  .att-tap button,.ct-tplCard,.adv-item .a-del,.ct-row .del,.modal-h .x {
    -webkit-backdrop-filter: none !important;
    backdrop-filter: none !important;
  }
}
/* v3.55 theme-aware glass surfaces END */'''


def build() -> bytes:
    source = BASE.read_bytes()
    actual = hashlib.sha256(source).hexdigest()
    assert actual == BASE_SHA, f"immutable v3.54 base changed: {actual}"
    html = source.decode("utf-8")
    assert html.count('const APP_VERSION = "3.54";') == 1
    assert html.count(CSS_ANCHOR) == 1
    html = html.replace('const APP_VERSION = "3.54";', 'const APP_VERSION = "3.55";')
    html = html.replace(CSS_ANCHOR, CSS_ANCHOR + "\n\n" + CSS)
    assert html.count('const APP_VERSION = "3.55";') == 1
    assert html.count("/* v3.55 theme-aware glass surfaces · same controls, layout and actions */") == 1
    return html.encode("utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="verify release archive and canonical match reproducible output")
    parser.add_argument("--check-archive", action="store_true", help="verify the immutable v3.55 archive after a newer canonical release exists")
    args = parser.parse_args()
    generated = build()
    if args.check or args.check_archive:
        assert ARCHIVE.exists() and ARCHIVE.read_bytes() == generated, "v3.55 archive differs from reproducible build"
        if args.check:
            assert CANONICAL.read_bytes() == generated, "canonical app differs from reproducible v3.55 build"
            print(f"v3.55 archive and canonical app match immutable v3.54 + glass CSS ({len(generated)} bytes, SHA256 {hashlib.sha256(generated).hexdigest()})")
        else:
            print(f"v3.55 archive matches immutable v3.54 + glass CSS ({len(generated)} bytes, SHA256 {hashlib.sha256(generated).hexdigest()})")
        return
    ARCHIVE.write_bytes(generated)
    CANONICAL.write_bytes(generated)
    print(f"Built {ARCHIVE.name} and {CANONICAL.name} ({len(generated)} bytes, SHA256 {hashlib.sha256(generated).hexdigest()})")


if __name__ == "__main__":
    main()
