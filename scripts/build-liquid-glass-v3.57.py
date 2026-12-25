#!/usr/bin/env python3
"""Build v3.57 from immutable v3.56 with screenshot-matched liquid glass."""
from pathlib import Path
import argparse
import hashlib

ROOT = Path(__file__).resolve().parent.parent
BASE = ROOT / "Hisaab-Pro-v3.56.html"
ARCHIVE = ROOT / "Hisaab-Pro-v3.57.html"
CANONICAL = ROOT / "hisaab_v3.html"
BASE_SHA = "e92c4c9d471c7d953535a65f537b6aaec2092fb41f82bd5be704d1d9dbbdaa3a"
CSS_ANCHOR = "/* v3.56 screenshot-led frosted glass END */"
CSS = r'''/* v3.57 liquid-glass material · preserves each control's existing geometry */
.liquid {
  background: rgba(255,255,255,.12);
  -webkit-backdrop-filter: blur(8px) saturate(160%);
  backdrop-filter: blur(8px) saturate(160%);
  box-shadow:
    inset 1px 1px 1px rgba(255,255,255,.9),
    inset -1px -1px 1px rgba(255,255,255,.6),
    inset 0 0 14px rgba(255,255,255,.35),
    0 10px 30px rgba(0,0,0,.22);
}

/* A little more backing on text-heavy floating surfaces keeps contrast comfortable. */
.drawer.liquid,.modal.liquid,.cmdk-box.liquid {
  background: color-mix(in srgb,var(--surface) 66%,rgba(255,255,255,.12));
}
.liquid.btn:not(.primary):not(.danger):not(.ok):not(.ghost) {
  background: rgba(255,255,255,.12);
  -webkit-backdrop-filter: blur(8px) saturate(160%);
  backdrop-filter: blur(8px) saturate(160%);
}
.liquid.btn:not(.primary):not(.danger):not(.ok):not(.ghost):not(:disabled):hover {
  background: rgba(255,255,255,.18);
}
.liquid.btn.primary:not(:disabled) {
  background-image: linear-gradient(145deg,rgba(255,255,255,.42),transparent 56%),var(--grad);
  box-shadow:
    inset 1px 1px 1px rgba(255,255,255,.9),
    inset -1px -1px 1px rgba(255,255,255,.48),
    inset 0 0 14px rgba(255,255,255,.25),
    0 10px 30px rgba(0,0,0,.22),
    0 10px 22px -12px rgba(99,102,241,.8);
}
.liquid.btn.danger:not(:disabled) {
  background: linear-gradient(145deg,rgba(255,255,255,.38),transparent 68%),
    color-mix(in srgb,var(--bad-soft) 82%,transparent);
}
.liquid.btn.ok:not(:disabled) {
  background: linear-gradient(145deg,rgba(255,255,255,.38),transparent 68%),
    color-mix(in srgb,var(--ok-soft) 82%,transparent);
}
.liquid.iconbtn,.liquid.btn.ghost {
  background: rgba(255,255,255,.12);
}
.liquid.iconbtn,.liquid.btn.ghost,.att-tap button.liquid,
.adv-item .a-del.liquid,.ct-row .del.liquid,.modal-h .x.liquid,
.nav button.active.liquid {
  -webkit-backdrop-filter: blur(8px) saturate(160%);
  backdrop-filter: blur(8px) saturate(160%);
}
.liquid.nav button.active,.nav button.active.liquid {
  background: linear-gradient(145deg,rgba(255,255,255,.45),transparent 72%),
    color-mix(in srgb,var(--primary-soft) 76%,transparent);
}
.liquid.seg button.on,.seg button.on.liquid,
.liquid.att-tabs button[aria-selected="true"],.att-tabs button[aria-selected="true"].liquid,
.liquid.att-mode button[aria-pressed="true"],.att-mode button[aria-pressed="true"].liquid,
.liquid.att-period button.on,.att-period button.on.liquid,
.liquid.att-tap button.on,.att-tap button.on.liquid {
  background: linear-gradient(145deg,rgba(255,255,255,.48),transparent 72%),
    color-mix(in srgb,var(--primary-soft) 76%,transparent);
}
.liquid.cmdk-item.on,.cmdk-item.on.liquid,.liquid.cmdk-item:hover,.cmdk-item:hover.liquid {
  background: linear-gradient(145deg,rgba(255,255,255,.45),transparent 72%),
    color-mix(in srgb,var(--primary-soft) 80%,transparent);
}
/* v3.57 liquid-glass material END */'''
SCRIPT = r'''<!-- v3.57 liquid-glass edge-refraction runtime BEGIN -->
<script>
(() => {
  const TARGETS = [
    ".sidebar", ".topbar", ".drawer", ".modal", ".cmdk-box", ".modal-f",
    ".drawer-head", ".modal-h", ".att-filterbar", ".att-pager",
    ".mp", ".gsearch", ".seg", ".att-tabs", ".att-mode", ".att-period",
    ".btn", ".iconbtn", ".nav button", ".mp button", ".seg button",
    ".att-tabs button", ".att-mode button", ".att-period button", ".att-tap button",
    ".cmdk-item", ".modal-h .x", ".adv-item .a-del", ".ct-row .del"
  ].join(",");
  const NS = "http://www.w3.org/2000/svg";
  const XLINK = "http://www.w3.org/1999/xlink";
  const BEZEL = 24;
  const STRENGTH = 60;
  const MAX_PIXELS = 650000;
  const MAX_CACHE_PIXELS = 1500000;
  const MAX_MAPS = 48;
  const observed = new WeakSet();
  const filters = new WeakMap();
  const maps = new Map();
  let cachedPixels = 0;
  let filterIndex = 0;
  let svg = null;
  let resizeObserver = null;

  const brands = navigator.userAgentData?.brands || [];
  const chromium = brands.some((brand) => /^(Chromium|Google Chrome|Microsoft Edge)$/i.test(brand.brand));
  const reduceTransparency = typeof matchMedia === "function" && matchMedia("(prefers-reduced-transparency: reduce)").matches;
  const canRefract = chromium && !reduceTransparency && typeof ResizeObserver === "function";

  function makeMap(w, h, radius) {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return "";
    const image = ctx.createImageData(w, h);
    const r = Math.min(radius, w / 2, h / 2);
    const bezel = Math.min(BEZEL, w / 2, h / 2);

    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const px = x + .5 - w / 2, py = y + .5 - h / 2;
      const qx = Math.abs(px) - (w / 2 - r), qy = Math.abs(py) - (h / 2 - r);
      const ox = Math.max(qx, 0), oy = Math.max(qy, 0), len = Math.hypot(ox, oy);
      const inside = r - len - Math.min(Math.max(qx, qy), 0);
      let nx = 0, ny = 0;
      if (len > 0) { nx = ox / len; ny = oy / len; }
      else if (qx > qy) nx = 1;
      else ny = 1;
      const t = Math.max(0, Math.min(1, 1 - inside / bezel)) ** 2;
      const i = (y * w + x) * 4;
      image.data[i] = 128 - Math.sign(px) * nx * t * 127;
      image.data[i + 1] = 128 - Math.sign(py) * ny * t * 127;
      image.data[i + 2] = 128;
      image.data[i + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
    return canvas.toDataURL("image/png");
  }

  function clearEffect(el, state) {
    if (!state) return;
    if (state.entry) {
      state.entry.refs = Math.max(0, state.entry.refs - 1);
      state.entry = null;
    }
    if (state.backdropFilter) el.style.setProperty("backdrop-filter", state.backdropFilter, state.backdropPriority);
    else el.style.removeProperty("backdrop-filter");
    if (state.webkitBackdropFilter) el.style.setProperty("-webkit-backdrop-filter", state.webkitBackdropFilter, state.webkitBackdropPriority);
    else el.style.removeProperty("-webkit-backdrop-filter");
  }

  function mapEntry(w, h, radius) {
    const key = `${w}:${h}:${Math.round(radius * 10) / 10}`;
    if (maps.has(key)) return maps.get(key);
    const pixels = w * h;
    if (maps.size >= MAX_MAPS || cachedPixels + pixels > MAX_CACHE_PIXELS) return null;
    const href = makeMap(w, h, radius);
    if (!href) return null;

    const filter = document.createElementNS(NS, "filter");
    filter.id = `hisaab-liquid-${++filterIndex}`;
    filter.setAttribute("color-interpolation-filters", "sRGB");
    filter.setAttribute("filterUnits", "userSpaceOnUse");
    const image = document.createElementNS(NS, "feImage");
    image.setAttribute("result", "map");
    image.setAttribute("preserveAspectRatio", "none");
    image.setAttribute("href", href);
    image.setAttributeNS(XLINK, "xlink:href", href);
    for (const node of [filter, image]) {
      node.setAttribute("x", "0");
      node.setAttribute("y", "0");
      node.setAttribute("width", String(w));
      node.setAttribute("height", String(h));
    }
    const displacement = document.createElementNS(NS, "feDisplacementMap");
    displacement.setAttribute("in", "SourceGraphic");
    displacement.setAttribute("in2", "map");
    displacement.setAttribute("scale", String(STRENGTH));
    displacement.setAttribute("xChannelSelector", "R");
    displacement.setAttribute("yChannelSelector", "G");
    filter.append(image, displacement);
    svg.appendChild(filter);

    const result = { key, filter, pixels, refs: 0 };
    maps.set(key, result);
    cachedPixels += pixels;
    return result;
  }

  if (canRefract) {
    svg = document.createElementNS(NS, "svg");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;pointer-events:none";
    document.body.appendChild(svg);

    resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const el = entry.target;
        const rect = el.getBoundingClientRect();
        const w = Math.round(rect.width), h = Math.round(rect.height);
        let state = filters.get(el);
        if (!w || !h || w * h > MAX_PIXELS) {
          clearEffect(el, state);
          continue;
        }
        const radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
        const key = `${w}:${h}:${Math.round(radius * 10) / 10}`;
        if (state && state.entry?.key === key) continue;
        const next = mapEntry(w, h, radius);
        if (!next) {
          clearEffect(el, state);
          continue;
        }

        if (!state) {
          state = {
            entry: null,
            backdropFilter: el.style.getPropertyValue("backdrop-filter"),
            backdropPriority: el.style.getPropertyPriority("backdrop-filter"),
            webkitBackdropFilter: el.style.getPropertyValue("-webkit-backdrop-filter"),
            webkitBackdropPriority: el.style.getPropertyPriority("-webkit-backdrop-filter")
          };
          filters.set(el, state);
        }
        if (state.entry) state.entry.refs = Math.max(0, state.entry.refs - 1);
        state.entry = next;
        next.refs++;
        const effect = `url(#${next.filter.id}) blur(2px) saturate(160%)`;
        el.style.setProperty("backdrop-filter", effect);
        el.style.setProperty("-webkit-backdrop-filter", effect);
      }
    });
  }

  function enhance(el) {
    if (el.nodeType !== 1 || !el.matches(TARGETS) || reduceTransparency) return;
    el.classList.add("liquid");
    if (resizeObserver && !observed.has(el)) {
      observed.add(el);
      resizeObserver.observe(el);
    }
  }

  function scan(root) {
    if (!root || root.nodeType !== 1) return;
    enhance(root);
    root.querySelectorAll(TARGETS).forEach(enhance);
  }

  function release(root) {
    if (!root || root.nodeType !== 1) return;
    const elements = [];
    if (root.classList?.contains("liquid")) elements.push(root);
    root.querySelectorAll?.(".liquid").forEach((el) => elements.push(el));
    for (const el of elements) {
      if (resizeObserver && observed.has(el)) {
        resizeObserver.unobserve(el);
        observed.delete(el);
      }
      const state = filters.get(el);
      if (state) {
        clearEffect(el, state);
        filters.delete(el);
      }
    }
  }

  scan(document.documentElement);
  if (typeof MutationObserver === "function") {
    const mutations = new MutationObserver((records) => {
      for (const record of records) {
        record.removedNodes.forEach(release);
        record.addedNodes.forEach(scan);
      }
    });
    mutations.observe(document.body, { childList: true, subtree: true });
  }
})();
</script>
<!-- v3.57 liquid-glass edge-refraction runtime END -->'''


def build() -> bytes:
    source = BASE.read_bytes()
    actual = hashlib.sha256(source).hexdigest()
    assert actual == BASE_SHA, f"immutable v3.56 base changed: {actual}"
    html = source.decode("utf-8")
    assert html.count('const APP_VERSION = "3.56";') == 1
    assert html.count(CSS_ANCHOR) == 1
    assert html.count("</body>") == 1
    assert html.count("</style>") == 1
    html = html.replace('const APP_VERSION = "3.56";', 'const APP_VERSION = "3.57";')
    html = html.replace(CSS_ANCHOR, CSS_ANCHOR + "\n\n" + CSS)
    html = html.replace("</body>", "\n\n" + SCRIPT + "\n\n</body>")
    assert html.count('const APP_VERSION = "3.57";') == 1
    assert html.count("/* v3.57 liquid-glass material · preserves each control's existing geometry */") == 1
    assert html.count("<!-- v3.57 liquid-glass edge-refraction runtime BEGIN -->") == 1
    assert html.count("<!-- v3.57 liquid-glass edge-refraction runtime END -->") == 1
    return html.encode("utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="verify release archive and canonical match reproducible output")
    args = parser.parse_args()
    generated = build()
    if args.check:
        assert ARCHIVE.exists() and ARCHIVE.read_bytes() == generated, "v3.57 archive differs from reproducible build"
        assert CANONICAL.read_bytes() == generated, "canonical app differs from reproducible v3.57 build"
        print(f"v3.57 archive and canonical app match immutable v3.56 + liquid glass ({len(generated)} bytes, SHA256 {hashlib.sha256(generated).hexdigest()})")
        return
    ARCHIVE.write_bytes(generated)
    CANONICAL.write_bytes(generated)
    print(f"Built {ARCHIVE.name} and {CANONICAL.name} ({len(generated)} bytes, SHA256 {hashlib.sha256(generated).hexdigest()})")


if __name__ == "__main__":
    main()
