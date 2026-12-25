#!/usr/bin/env python3
"""Build v3.56 from immutable v3.55 with a screenshot-led frosted-glass refinement."""
from pathlib import Path
import argparse
import hashlib

ROOT = Path(__file__).resolve().parent.parent
BASE = ROOT / "Hisaab-Pro-v3.55.html"
ARCHIVE = ROOT / "Hisaab-Pro-v3.56.html"
CANONICAL = ROOT / "hisaab_v3.html"
BASE_SHA = "e920a9a0d9c14391eb65162adeaa4f00c9d08727be916554e0b87b131c1eb9ec"
CSS_ANCHOR = "/* v3.55 theme-aware glass surfaces END */"
CSS = r'''/* v3.56 screenshot-led frosted glass · clear material, restrained surfaces */
:root {
  --glass-bar: color-mix(in srgb,var(--surface) 60%,transparent);
  --glass-panel: color-mix(in srgb,var(--surface) 88%,transparent);
  --glass-menu: color-mix(in srgb,var(--surface) 72%,transparent);
  --glass-control: color-mix(in srgb,var(--surface) 55%,transparent);
  --glass-rail: color-mix(in srgb,var(--surface-3) 58%,transparent);
  --glass-edge: color-mix(in srgb,var(--line) 64%,transparent);
  --glass-rim: rgba(255,255,255,.76);
  --glass-glint: rgba(255,255,255,.68);
  --glass-glint-soft: rgba(255,255,255,.27);
  --glass-depth: rgba(26,38,66,.24);
}
html[data-theme="dark"] {
  --glass-bar: color-mix(in srgb,var(--surface) 70%,transparent);
  --glass-panel: color-mix(in srgb,var(--surface) 91%,transparent);
  --glass-menu: color-mix(in srgb,var(--surface) 78%,transparent);
  --glass-control: color-mix(in srgb,var(--surface) 64%,transparent);
  --glass-rail: color-mix(in srgb,var(--surface-3) 66%,transparent);
  --glass-edge: color-mix(in srgb,var(--line) 72%,transparent);
  --glass-rim: rgba(255,255,255,.22);
  --glass-glint: rgba(255,255,255,.20);
  --glass-glint-soft: rgba(255,255,255,.10);
  --glass-depth: rgba(0,0,0,.50);
}

/* Stronger frost belongs on the chrome and floating surfaces, not every content card. */
.sidebar,.topbar,.drawer,.modal,.cmdk-box,.modal-f,.att-filterbar,
.mp,.gsearch,.seg,.att-tabs,.att-mode,.att-period {
  -webkit-backdrop-filter: blur(24px) saturate(180%);
  backdrop-filter: blur(24px) saturate(180%);
}
.sidebar {
  background:
    linear-gradient(180deg,var(--glass-glint-soft),transparent 44%),
    linear-gradient(135deg,color-mix(in srgb,var(--primary) 6%,transparent),transparent 66%),
    var(--glass-bar);
  border-right-color: var(--glass-edge);
  box-shadow: inset -1px 0 0 var(--glass-rim),12px 0 34px -24px var(--glass-depth);
}
.topbar {
  background:
    linear-gradient(180deg,var(--glass-glint-soft),transparent 48%),
    linear-gradient(135deg,color-mix(in srgb,var(--primary) 5%,transparent),transparent 68%),
    var(--glass-bar);
  border-bottom-color: var(--glass-edge);
  box-shadow: inset 0 1px 0 var(--glass-rim),0 12px 30px -24px var(--glass-depth);
}
.drawer,.modal {
  background: linear-gradient(180deg,var(--glass-glint-soft),transparent 40%),var(--glass-panel);
  border-color: var(--glass-edge);
  box-shadow: var(--shadow-3),inset 0 1px 0 var(--glass-rim),inset 0 -1px 0 var(--glass-glint-soft);
  -webkit-backdrop-filter: blur(26px) saturate(180%);
  backdrop-filter: blur(26px) saturate(180%);
}
.cmdk-box {
  background: linear-gradient(180deg,var(--glass-glint),transparent 36%),var(--glass-menu);
  border-color: var(--glass-edge);
  box-shadow: var(--shadow-3),0 18px 44px -26px var(--glass-depth),
    inset 0 1px 0 var(--glass-rim),inset 0 -1px 0 var(--glass-glint-soft);
  -webkit-backdrop-filter: blur(28px) saturate(185%);
  backdrop-filter: blur(28px) saturate(185%);
}
.overlay,.cmdk {
  -webkit-backdrop-filter: blur(10px) saturate(120%);
  backdrop-filter: blur(10px) saturate(120%);
}

/* Glass header lips stay inside existing dialog/drawer bars. */
.drawer-head,.modal-h {
  background: linear-gradient(180deg,var(--glass-glint-soft),transparent 92%);
  border-color: var(--glass-edge);
}
.modal-f {
  background: linear-gradient(180deg,var(--glass-glint-soft),transparent 78%),var(--glass-panel);
  border-color: var(--glass-edge);
  box-shadow: inset 0 1px 0 var(--glass-rim);
  -webkit-backdrop-filter: blur(22px) saturate(175%);
  backdrop-filter: blur(22px) saturate(175%);
}
.att-filterbar {
  background: linear-gradient(155deg,var(--glass-glint-soft),transparent 62%),var(--glass-menu);
  border-color: var(--glass-edge);
  box-shadow: 0 8px 24px -22px var(--glass-depth),inset 0 1px 0 var(--glass-rim);
}

/* Controls read as individual translucent capsules over the original surfaces. */
.mp,.gsearch {
  background: linear-gradient(155deg,var(--glass-glint),transparent 72%),var(--glass-control);
  border-color: var(--glass-edge);
  box-shadow: inset 0 1px 0 var(--glass-rim),inset 0 -1px 0 var(--glass-glint-soft),
    0 5px 15px -13px var(--glass-depth),var(--shadow-1);
}
.seg,.att-tabs,.att-mode,.att-period {
  background: linear-gradient(155deg,var(--glass-glint-soft),transparent 80%),var(--glass-rail);
  border-color: var(--glass-edge);
  box-shadow: inset 0 1px 0 var(--glass-rim),inset 0 -1px 0 var(--glass-glint-soft),var(--shadow-1);
}
.mp button:hover {
  background: linear-gradient(155deg,var(--glass-glint),transparent 82%),var(--glass-panel);
  box-shadow: inset 0 1px 0 var(--glass-rim),0 3px 9px -7px var(--glass-depth);
}
.btn:not(.primary):not(.danger):not(.ok):not(.ghost),.iconbtn,
.att-tap button,.adv-item .a-del,.ct-row .del,.modal-h .x {
  background: linear-gradient(155deg,var(--glass-glint),var(--glass-glint-soft) 26%,transparent 70%),var(--glass-control);
  border-color: var(--glass-edge);
  box-shadow: inset 0 1px 0 var(--glass-rim),inset 0 -1px 0 var(--glass-glint-soft),
    0 6px 16px -14px var(--glass-depth),var(--shadow-1);
  -webkit-backdrop-filter: blur(16px) saturate(170%);
  backdrop-filter: blur(16px) saturate(170%);
}
.btn:not(.primary):not(.danger):not(.ok):not(.ghost):not(:disabled):hover {
  background: linear-gradient(155deg,var(--glass-glint),var(--glass-glint-soft) 32%,transparent 74%),var(--glass-panel);
  border-color: color-mix(in srgb,var(--primary) 26%,var(--glass-edge));
  box-shadow: 0 10px 22px -12px color-mix(in srgb,var(--primary) 36%,var(--glass-depth)),
    inset 0 1px 0 var(--glass-rim),inset 0 -1px 0 var(--glass-glint-soft),var(--shadow-1);
}
.btn.primary:not(:disabled) {
  background-image: linear-gradient(150deg,rgba(255,255,255,.58),rgba(255,255,255,.10) 24%,transparent 58%),var(--grad);
  box-shadow: 0 10px 24px -13px rgba(99,102,241,.8),
    inset 0 1px 0 rgba(255,255,255,.72),inset 0 -1px 0 rgba(37,28,115,.20);
}
.btn.danger:not(:disabled),.btn.ok:not(:disabled) {
  background-image: linear-gradient(155deg,var(--glass-glint),transparent 76%);
  box-shadow: inset 0 1px 0 var(--glass-rim),inset 0 -1px 0 var(--glass-glint-soft),var(--shadow-1);
}
.btn.danger:not(:disabled) {
  background-color: color-mix(in srgb,var(--bad-soft) 78%,transparent);
  border-color: color-mix(in srgb,var(--bad) 24%,var(--glass-edge));
}
.btn.ok:not(:disabled) {
  background-color: color-mix(in srgb,var(--ok-soft) 78%,transparent);
  border-color: color-mix(in srgb,var(--ok) 24%,var(--glass-edge));
}
.btn.danger:not(:disabled):hover { border-color: color-mix(in srgb,var(--bad) 48%,var(--glass-edge)); }
.btn.ok:not(:disabled):hover { border-color: color-mix(in srgb,var(--ok) 42%,var(--glass-edge)); }
.btn.ghost {
  background: linear-gradient(155deg,var(--glass-glint-soft),transparent 76%),var(--glass-control);
  border-color: var(--glass-edge);
  box-shadow: inset 0 1px 0 var(--glass-rim),0 4px 12px -11px var(--glass-depth);
  -webkit-backdrop-filter: blur(16px) saturate(170%);
  backdrop-filter: blur(16px) saturate(170%);
}
.btn.ghost:not(:disabled):hover {
  background: linear-gradient(155deg,var(--glass-glint),transparent 72%),var(--glass-panel);
  border-color: color-mix(in srgb,var(--primary) 22%,var(--glass-edge));
}
.iconbtn:not(:disabled):hover {
  border-color: color-mix(in srgb,var(--primary) 26%,var(--glass-edge));
  box-shadow: 0 9px 20px -13px color-mix(in srgb,var(--primary) 36%,var(--glass-depth)),
    inset 0 1px 0 var(--glass-rim),inset 0 -1px 0 var(--glass-glint-soft),var(--shadow-1);
}
.nav button.active {
  background: linear-gradient(155deg,var(--glass-glint),transparent 78%),
    color-mix(in srgb,var(--primary-soft) 70%,transparent);
  box-shadow: inset 0 1px 0 var(--glass-rim),inset 0 -1px 0 var(--glass-glint-soft),
    0 6px 18px -15px var(--glass-depth);
  -webkit-backdrop-filter: blur(16px) saturate(170%);
  backdrop-filter: blur(16px) saturate(170%);
}
.seg button.on,.att-tabs button[aria-selected="true"],.att-mode button[aria-pressed="true"] {
  background: linear-gradient(155deg,var(--glass-glint),transparent 78%),var(--glass-panel);
  box-shadow: inset 0 1px 0 var(--glass-rim),inset 0 -1px 0 var(--glass-glint-soft),
    0 4px 12px -10px var(--glass-depth),var(--shadow-1);
}
.att-period button.on,.att-tap button.on {
  background: linear-gradient(155deg,var(--glass-glint),transparent 80%),
    color-mix(in srgb,var(--primary-soft) 78%,transparent);
  box-shadow: inset 0 1px 0 var(--glass-rim),inset 0 -1px 0 var(--glass-glint-soft),
    0 0 0 2px color-mix(in srgb,var(--primary) 16%,transparent);
}

/* Float the command menu like the reference; keep passive cards and calendar cells crisp. */
.cmdk-item.on,.cmdk-item:hover {
  background: linear-gradient(155deg,var(--glass-glint),transparent 78%),
    color-mix(in srgb,var(--primary-soft) 82%,transparent);
  box-shadow: inset 0 1px 0 var(--glass-rim),
    inset 3px 0 0 color-mix(in srgb,var(--primary) 70%,transparent);
}
.card-h,.att-panel-head,.att-pager {
  background-image: none;
  background-color: transparent;
  border-color: var(--line-2);
}
.ct-dayhead {
  background: var(--surface-2);
  border-color: var(--line);
}
.att-cal-cell { background: var(--surface); }
.att-cal-cell:hover,.att-cal-cell.out { background: var(--surface-2); }
.ct-tplCard {
  background: var(--surface-2,#fff);
  border-color: var(--line);
  box-shadow: none;
  -webkit-backdrop-filter: none;
  backdrop-filter: none;
}
.ct-tplCard.on { box-shadow: 0 0 0 3px var(--primary-soft); }

/* Older browsers and reduced-transparency preferences keep opaque, high-contrast surfaces. */
@supports not (backdrop-filter: blur(1px)) and not (-webkit-backdrop-filter: blur(1px)) {
  :root,html[data-theme="dark"] {
    --glass-bar: var(--surface);
    --glass-panel: var(--surface);
    --glass-menu: var(--surface);
    --glass-control: var(--surface);
    --glass-rail: var(--surface-3);
  }
}
@media (prefers-reduced-transparency: reduce) {
  :root,html[data-theme="dark"] {
    --glass-bar: var(--surface);
    --glass-panel: var(--surface);
    --glass-menu: var(--surface);
    --glass-control: var(--surface);
    --glass-rail: var(--surface-3);
  }
  .sidebar,.topbar,.drawer,.modal,.cmdk-box,.modal-f,.att-filterbar,
  .mp,.gsearch,.seg,.att-tabs,.att-mode,.att-period,.btn,.iconbtn,.nav button.active,
  .att-tap button,.adv-item .a-del,.ct-row .del,.modal-h .x {
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }
}
@media print {
  .sidebar,.topbar,.drawer,.modal,.cmdk-box,.modal-f,.att-filterbar,
  .mp,.gsearch,.seg,.att-tabs,.att-mode,.att-period,.btn,.iconbtn,.nav button.active,
  .att-tap button,.adv-item .a-del,.ct-row .del,.modal-h .x {
    -webkit-backdrop-filter: none !important;
    backdrop-filter: none !important;
  }
}
/* v3.56 screenshot-led frosted glass END */'''


def build() -> bytes:
    source = BASE.read_bytes()
    actual = hashlib.sha256(source).hexdigest()
    assert actual == BASE_SHA, f"immutable v3.55 base changed: {actual}"
    html = source.decode("utf-8")
    assert html.count('const APP_VERSION = "3.55";') == 1
    assert html.count(CSS_ANCHOR) == 1
    html = html.replace('const APP_VERSION = "3.55";', 'const APP_VERSION = "3.56";')
    html = html.replace(CSS_ANCHOR, CSS_ANCHOR + "\n\n" + CSS)
    assert html.count('const APP_VERSION = "3.56";') == 1
    assert html.count("/* v3.56 screenshot-led frosted glass · clear material, restrained surfaces */") == 1
    return html.encode("utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="verify release archive and canonical app match reproducible output")
    parser.add_argument("--check-archive", action="store_true", help="verify the immutable v3.56 archive after a newer canonical release exists")
    args = parser.parse_args()
    generated = build()
    if args.check or args.check_archive:
        assert ARCHIVE.exists() and ARCHIVE.read_bytes() == generated, "v3.56 archive differs from reproducible build"
        if args.check:
            assert CANONICAL.read_bytes() == generated, "canonical app differs from reproducible v3.56 build"
            print(f"v3.56 archive and canonical app match immutable v3.55 + frosted-glass refinement ({len(generated)} bytes, SHA256 {hashlib.sha256(generated).hexdigest()})")
        else:
            print(f"v3.56 archive matches immutable v3.55 + frosted-glass refinement ({len(generated)} bytes, SHA256 {hashlib.sha256(generated).hexdigest()})")
        return
    ARCHIVE.write_bytes(generated)
    CANONICAL.write_bytes(generated)
    print(f"Built {ARCHIVE.name} and {CANONICAL.name} ({len(generated)} bytes, SHA256 {hashlib.sha256(generated).hexdigest()})")


if __name__ == "__main__":
    main()
