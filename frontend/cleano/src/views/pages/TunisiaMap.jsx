// ============================================================
// TunisiaMap.jsx  (à placer à côté de MapPage.jsx, dans src/views/pages/)
// Placez tn.svg (version simplemaps, 24 gouvernorats) dans /public/tn.svg
// Carte rose, centrée, entièrement visible, cliquable.
// ============================================================
import { useEffect, useRef, useState } from "react";

// id du <path> dans tn.svg  ->  clé utilisée par MapPage / gouvernoratsStore
const SVG_TO_KEY = {
  TN11: "tunis",      TN12: "ariana",     TN13: "benarous",  TN14: "manouba",
  TN21: "nabeul",     TN22: "zaghouan",   TN23: "bizerte",
  TN31: "beja",       TN32: "jendouba",   TN33: "lekef",     TN34: "siliana",
  TN41: "kairouan",   TN42: "kasserine",  TN43: "sididouzid",
  TN51: "sousse",     TN52: "monastir",   TN53: "mahdia",    TN61: "sfax",
  TN71: "gafsa",      TN72: "tozeur",     TN73: "kebili",
  TN81: "gabes",      TN82: "mednine",    TN83: "tataouine",
};
const KEY_TO_SVG = Object.fromEntries(Object.entries(SVG_TO_KEY).map(([a, b]) => [b, a]));

export const GOV_IDS = Object.values(SVG_TO_KEY);

// ── Palette rose ──
const PINK = {
  base:     "#FBCFE8",
  hover:    "#F472B6",
  selected: "#E7398B",
  stroke:   "#FFFFFF",
  navy:     "#1B2559",
};

// viewBox recadré sur la Tunisie de ce tn.svg (x y largeur hauteur)
const TN_VIEWBOX = "285 40 430 920";

const FULL   = TN_VIEWBOX.split(" ").map(Number);
const ASPECT = FULL[2] / FULL[3];
const ZOOM_MS = 650;      // durée de l'animation de zoom
const ZOOM_PAD = 1.5;     // marge autour du gouvernorat (1 = collé aux bords)
const ZOOM_MIN_W = 110;   // largeur minimale affichée (évite un zoom énorme sur les petits gouvernorats)

const DESKTOP_HEIGHT = "clamp(540px, 90vh, 920px)";
const MOBILE_WIDTH   = "min(100%, 360px)";

const STYLES = `
  @keyframes pinDrop {
    0%   { transform: translate(-50%,-160%) scale(.5); opacity:0; }
    65%  { transform: translate(-50%,-92%)  scale(1.18); opacity:1; }
    82%  { transform: translate(-50%,-106%) scale(.94); }
    100% { transform: translate(-50%,-100%) scale(1); opacity:1; }
  }
  @keyframes pinPulse {
    0%,100% { transform:translateX(-50%) scale(1);   opacity:.4; }
    50%     { transform:translateX(-50%) scale(1.8); opacity:.1; }
  }
  @keyframes ripple {
    0%   { transform:translate(-50%,-50%) scale(0);   opacity:.65; }
    100% { transform:translate(-50%,-50%) scale(3.5); opacity:0; }
  }
`;

if (typeof document !== "undefined" && !document.getElementById("tunisia-map-styles")) {
  const s = document.createElement("style");
  s.id = "tunisia-map-styles";
  s.textContent = STYLES;
  document.head.appendChild(s);
}

const applySize = (svg, mobile) => {
  if (mobile) {
    svg.style.width    = MOBILE_WIDTH;
    svg.style.height   = "auto";
  } else {
    svg.style.width    = "auto";
    svg.style.height   = DESKTOP_HEIGHT;
  }
  svg.style.maxWidth = "100%";
};

const TunisiaMap = ({ selected, hovered, onSelect, onHover, onLeave, isMobile = false }) => {
  const containerRef = useRef(null);
  const svgRef       = useRef(null);
  const wrapRef      = useRef(null);
  const vbRef        = useRef([...FULL]);
  const animRef      = useRef(0);
  const [pinPos, setPinPos] = useState(null);
  const [ready, setReady]   = useState(false);

  // Toujours appeler les dernières fonctions
  const handlers = useRef({ onSelect, onHover, onLeave });
  handlers.current = { onSelect, onHover, onLeave };

  // ── Chargement du SVG ──
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let cancelled = false;

    fetch("/tn.svg")
      .then(r => r.text())
      .then(svgText => {
        if (cancelled) return;
        container.innerHTML = svgText;
        const svg = container.querySelector("svg");
        if (!svg) throw new Error("no svg");
        svgRef.current = svg;

        svg.setAttribute("viewBox", TN_VIEWBOX);
        svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
        ["width", "height", "x", "y", "fill", "stroke"].forEach(a => svg.removeAttribute(a));
        svg.style.cssText = "display:block;margin:0 auto;overflow:visible;";

        // On ne garde que les régions : on retire les groupes de points/labels
        const features = svg.querySelector("#features");
        Array.from(svg.children).forEach(ch => { if (ch !== features) ch.remove(); });

        // Style de base (rose) + événements
        Object.entries(SVG_TO_KEY).forEach(([svgId, key]) => {
          const el = svg.querySelector(`[id="${svgId}"]`);
          if (!el) return;
          el.style.fill           = PINK.base;
          el.style.stroke         = PINK.stroke;
          el.style.strokeWidth    = "1";
          el.style.vectorEffect   = "non-scaling-stroke";
          el.style.strokeLinejoin = "round";
          el.style.cursor         = "pointer";
          el.style.transition     = "fill .18s, filter .18s";
          el.addEventListener("mouseenter", () => handlers.current.onHover?.(key));
          el.addEventListener("mouseleave", () => handlers.current.onLeave?.());
          el.addEventListener("click",      () => handlers.current.onSelect?.(key));
          el.addEventListener("touchend",   (e) => { e.preventDefault(); handlers.current.onSelect?.(key); });
        });

        applySize(svg, isMobile);
        setReady(true);
      })
      .catch(() => {
        container.innerHTML = `<p style="color:#fff;text-align:center;padding:20px;font-size:13px;">
          Placez <strong>tn.svg</strong> dans <code>/public/</code></p>`;
      });

    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (svgRef.current) applySize(svgRef.current, isMobile);
  }, [isMobile, ready]);

  // ── Couleurs ──
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || !ready) return;
    Object.entries(SVG_TO_KEY).forEach(([svgId, key]) => {
      const el = svg.querySelector(`[id="${svgId}"]`);
      if (!el) return;
      if (key === selected) {
        el.style.fill = PINK.selected;
        el.style.filter = "drop-shadow(0 3px 10px rgba(231,57,139,0.6))";
        el.style.strokeWidth = "2";
        el.parentNode.appendChild(el); // premier plan
      } else if (key === hovered) {
        el.style.fill = PINK.hover;
        el.style.filter = "drop-shadow(0 2px 6px rgba(244,114,182,0.5))";
        el.style.strokeWidth = "1.5";
      } else {
        el.style.fill = PINK.base;
        el.style.filter = "none";
        el.style.strokeWidth = "1";
      }
    });
  }, [selected, hovered, ready]);

  // ── Zoom animé sur le gouvernorat sélectionné (retour à la vue complète si aucun) ──
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || !ready) return;
    cancelAnimationFrame(animRef.current);
    setPinPos(null);

    let target = FULL;
    let el = null;
    if (selected) {
      el = svg.querySelector(`[id="${KEY_TO_SVG[selected]}"]`);
      if (el) {
        const b = el.getBBox();
        const w = Math.max(b.width * ZOOM_PAD, b.height * ZOOM_PAD * ASPECT, ZOOM_MIN_W);
        if (w < FULL[2]) {
          const h = w / ASPECT;
          target = [b.x + b.width / 2 - w / 2, b.y + b.height / 2 - h / 2, w, h];
        }
      }
    }

    const placePin = () => {
      if (!el || !wrapRef.current) return;
      const b       = el.getBBox();
      const svgRect = svg.getBoundingClientRect();
      const wrap    = wrapRef.current.getBoundingClientRect();
      const [vx, vy, vw, vh] = vbRef.current;
      const scale = Math.min(svgRect.width / vw, svgRect.height / vh);
      const offX  = (svgRect.width  - vw * scale) / 2;
      const offY  = (svgRect.height - vh * scale) / 2;
      const cx = (b.x - vx + b.width  / 2) * scale + offX + (svgRect.left - wrap.left);
      const cy = (b.y - vy + b.height / 2) * scale + offY + (svgRect.top  - wrap.top);
      setPinPos({ x: (cx / wrap.width) * 100, y: (cy / wrap.height) * 100 });
    };

    const from = [...vbRef.current];
    const t0 = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - t0) / ZOOM_MS);
      const e = 1 - Math.pow(1 - p, 3); // easeOutCubic
      const cur = from.map((v, i) => v + (target[i] - v) * e);
      vbRef.current = cur;
      svg.setAttribute("viewBox", cur.join(" "));
      if (p < 1) animRef.current = requestAnimationFrame(step);
      else if (selected) placePin();
    };
    animRef.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(animRef.current);
  }, [selected, isMobile, ready]);

  return (
    <div
      ref={wrapRef}
      style={{ position: "relative", width: "100%", display: "flex", justifyContent: "center" }}
    >
      <div ref={containerRef} style={{ maxWidth: "100%" }} />

      {pinPos && (
        <div
          key={selected}
          style={{ position: "absolute", left: `${pinPos.x}%`, top: `${pinPos.y}%`, pointerEvents: "none", zIndex: 10 }}
        >
          <div style={{ position: "absolute", left: "50%", top: "50%", width: 52, height: 52, borderRadius: "50%", border: `2px solid ${PINK.navy}`, animation: "ripple 0.65s ease-out forwards" }} />
          <div style={{ position: "absolute", left: "50%", bottom: 0, transform: "translate(-50%,-100%)", animation: "pinDrop 0.5s cubic-bezier(0.34,1.56,0.64,1) forwards" }}>
            <svg width="28" height="38" viewBox="0 0 30 40" fill="none">
              <path d="M15 0C6.72 0 0 6.72 0 15C0 26.25 15 40 15 40C15 40 30 26.25 30 15C30 6.72 23.28 0 15 0Z" fill={PINK.navy} />
              <circle cx="15" cy="15" r="6.5" fill="white" opacity="0.95" />
              <circle cx="15" cy="15" r="3.8" fill="#E7398B" />
            </svg>
          </div>
          <div style={{ position: "absolute", left: "50%", bottom: -5, width: 16, height: 5, borderRadius: "50%", background: "rgba(27,37,89,0.3)", animation: "pinPulse 1.6s ease-in-out infinite" }} />
        </div>
      )}
    </div>
  );
};

export default TunisiaMap;