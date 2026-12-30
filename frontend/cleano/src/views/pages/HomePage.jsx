// ============================================================
// src/views/pages/HomePage.jsx — Responsive mobile
// ============================================================
import { useRef, useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence, useScroll, useTransform } from "framer-motion";
import { CATEGORIES } from "../../models/Category";
import useAppStore from "../../store/useAppStore";
import { isShop } from "../../lib/shop";
const API_URL =
  import.meta.env.VITE_API_URL ||
  (typeof window !== "undefined" ? `http://${window.location.hostname}:3000` : "http://localhost:3000");

// Produits statiques fallback (mêmes données que ProductsPage)
const STATIC_PRODUCTS = [
  { id:1, name:"Anti-Calcaire",            subtitle:"Décapant surpuissant",               desc:"مزيل للجير",               img:"/image00001.png",    color:"#1a1a1a", badge:"Noir",  price:15, categoryName:"Sanitaire" },
  { id:2, name:"Nettoyant Vitres",          subtitle:"Anti Trace – Séchage rapide",        desc:"منظف الزجاج",              img:"/image00002.png",    color:"#4fc3f7", badge:"Bleu",  price:15, categoryName:"Vitres" },
  { id:3, name:"Super Dégraissant Cuisine", subtitle:"Four · Friteuse · Hotte",            desc:"مزيل الدهون القوي للمطبخ",img:"/image00003.png",    color:"#f9a825", badge:"Jaune", price:15, categoryName:"Cuisine" },
  { id:4, name:"Spécial Tissu",             subtitle:"Dégraissant Ultra-Actif",             desc:"خاص بالأقمشة",             img:"/image00004.png",    color:"#bdbdbd", badge:"Blanc", price:15, categoryName:"Tissu" },
  { id:5, name:"Multi-Usage Sanitaire",     subtitle:"Nettoyant · Désinfectant · Parfumé", desc:"متعدد الاستخدامات للحمام",img:"/image00005.png",    color:"#8bc34a", badge:"Vert",  price:15, categoryName:"Sanitaire" },
  { id:6, name:"Super Anti-Tache",          subtitle:"Nettoyant Toutes Surfaces",           desc:"مضاد للبقع فائق الفعالية",img:"/product-vitres.png",color:"#E7398B", badge:"Rose",  price:15, categoryName:"Multi-usage" },
];

// Table de correspondance name → couleur/badge (mêmes données que ProductsPage)
const PRODUCT_STYLE_MAP = {
  "liquide vaisselle":        { color:"#EAB308", badge:"Jaune" },
  "sol & surface":            { color:"#1B2559", badge:"Bleu marine" },
  "anti-calcaire":            { color:"#1a1a1a", badge:"Noir"  },
  "nettoyant vitres":         { color:"#4fc3f7", badge:"Bleu"  },
  "super dégraissant":        { color:"#f9a825", badge:"Jaune" },
  "super dégraissant cuisine":{ color:"#f9a825", badge:"Jaune" },
  "spécial tissu":            { color:"#bdbdbd", badge:"Blanc" },
  "special tissu":            { color:"#bdbdbd", badge:"Blanc" },
  "multi-usage sanitaire":    { color:"#8bc34a", badge:"Vert"  },
  "super anti-tache":         { color:"#E7398B", badge:"Rose"  },
};

const resolveStyle = (name, idx) => {
  const key = name?.toLowerCase().trim() ?? "";
  if (PRODUCT_STYLE_MAP[key]) return PRODUCT_STYLE_MAP[key];
  for (const [k, v] of Object.entries(PRODUCT_STYLE_MAP)) {
    if (key.includes(k) || k.includes(key)) return v;
  }
  const FALLBACK_COLORS = ["#6366F1","#10B981","#F59E0B","#3B82F6","#8B5CF6","#F97316","#EC4899","#14B8A6"];
  const FALLBACK_BADGES = ["Violet","Vert","Orange","Bleu","Mauve","Orange","Rose","Cyan"];
  return { color: FALLBACK_COLORS[idx % FALLBACK_COLORS.length], badge: FALLBACK_BADGES[idx % FALLBACK_BADGES.length] };
};

const extractArabic = (text) => {
  if (!text) return "";
  const match = text.match(/[\u0600-\u06FF][^.،\n]*/);
  return match ? match[0].trim().replace(/[.،\s]+$/, "") : "";
};

const extractSubtitle = (text, fallback) => {
  if (!text) return fallback;
  const noAr = text.replace(/[\u0600-\u06FF].*/, "").trim();
  const parts = noAr.split(".");
  return parts[0]?.trim() || fallback;
};

const mapDbProduct = (p, idx) => {
  const { color, badge } = resolveStyle(p.name, idx);
  return {
    id:       p.id,
    name:     p.name,
    subtitle: extractSubtitle(p.description, p.name),
    desc:     extractArabic(p.description),
    img:      p.image || `/image0000${(idx % 5) + 1}.png`,
    color,
    badge,
    price:    parseFloat(p.price) || 0,
    stock:    p.stock ?? null,
    categoryId:   p.category_id ?? null,
    categoryName: p.category_name || "",
  };
};

// ── Filtrage par catégorie ─────────────────────────────────────
const norm = (s) =>
  (s || "").toString().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();

// 1) la catégorie enregistrée en base, si elle correspond à l'une des 6
// 2) sinon, le nom du produit (l'ordre des règles compte)
const NAME_RULES = [
  ["auto",         /tissu/],
  ["vitres",       /vitre/],
  ["sols",         /\bsols?\b/],
  ["sanitaire",    /sanitaire|calcaire|\bwc\b/],
  ["cuisine",      /vaisselle|degraissant|cuisine/],
  ["desinfection", /tache|multi/],
];

const categoryOf = (product) => {
  const dbCat = norm(product.categoryName);
  const fromDb = dbCat && CUSTOM_CATEGORIES.find((c) => c.match.some((k) => dbCat.includes(norm(k))));
  if (fromDb) return fromDb.id;
  const name = norm(product.name);
  return NAME_RULES.find(([, rule]) => rule.test(name))?.[0] ?? null;
};

// ── Hook : charge les produits depuis l'API (une seule fois pour la page) ──
const useProducts = () => {
  const [dbProducts, setDbProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API_URL}/api/products`)
      .then((r) => r.json())
      .then((data) => {
        const list = data.products ?? data ?? [];
        if (list.length > 0) {
          // Même filtre que ProductsPage : nom vide ou "pd"
          const clean = list.filter(
            (p) => p.name && p.name.trim().toLowerCase() !== "pd"
          );
          setDbProducts(clean.map((p, i) => mapDbProduct(p, i)));
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const products = dbProducts.length > 0 ? dbProducts : STATIC_PRODUCTS;
  return { products, loading };
};

// ── Hook responsive ────────────────────────────────────────────
const useIsMobile = (bp = 640) => {
  const [mobile, setMobile] = useState(
    typeof window !== "undefined" ? window.innerWidth < bp : false
  );
  useEffect(() => {
    const h = () => setMobile(window.innerWidth < bp);
    window.addEventListener("resize", h, { passive: true });
    return () => window.removeEventListener("resize", h);
  }, [bp]);
  return mobile;
};

// ProductShowcaseCard — design "vitrine" distinct de la page Produits :
// halo coloré derrière l'image, badge plein en couleur, barre d'accent en bas.
// `compact` : version réduite utilisée sur mobile (cartes plus petites, ~4 visibles à l'écran).
const ProductShowcaseCard = ({ product, onSelect, isFavorite, onToggleFavorite, compact, hideBadge }) => (
  <motion.div
    onClick={() => onSelect && onSelect(product)}
    whileHover={{ y: -8 }}
    whileTap={{ scale: 0.98 }}
    transition={{ type: "spring", stiffness: 280, damping: 24 }}
    style={{
      position: "relative", cursor: "pointer", borderRadius: compact ? 16 : 24, overflow: "hidden",
      flex: "0 0 auto", width: compact ? "min(42vw, 168px)" : "min(84vw, 300px)", scrollSnapAlign: "start",
      background: "#fff",
      boxShadow: `0 ${compact ? 6 : 12}px ${compact ? 16 : 30}px ${product.color}2e, 0 4px 10px rgba(39,47,103,0.10)`,
      border: `1.5px solid ${product.color}30`,
    }}
  >
    {/* Favori */}
    <motion.button
      whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }}
      onClick={(e) => { e.stopPropagation(); onToggleFavorite(product); }}
      style={{
        position:"absolute", top: compact ? 8 : 12, right: compact ? 8 : 12, zIndex:10,
        background:"rgba(255,255,255,0.92)", border:"none", borderRadius:"50%",
        width: compact ? 26 : 34, height: compact ? 26 : 34,
        display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer",
        boxShadow:"0 2px 8px rgba(0,0,0,0.12)",
      }}
    >
      <svg width={compact ? 12 : 16} height={compact ? 12 : 16} viewBox="0 0 24 24"
        fill={isFavorite ? "#E7398B" : "none"}
        stroke={isFavorite ? "#E7398B" : "#8892B0"}
        strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
      </svg>
    </motion.button>

    {/* Badge plein en couleur */}
    {!hideBadge && (
    <div style={{
      position:"absolute", top: compact ? 8 : 14, left: compact ? 8 : 14, zIndex:10,
      background:product.color, padding: compact ? "3px 8px" : "5px 12px", borderRadius:20,
      boxShadow:`0 4px 12px ${product.color}66`,
    }}>
      <span style={{ fontSize: compact ? 8 : 10, fontWeight:700, color:"#fff", fontFamily:"'Rubik', sans-serif", letterSpacing:".04em" }}>{product.badge}</span>
    </div>
    )}

    {/* Zone image avec halo coloré */}
    <div style={{
      height: compact ? 150 : 300, position:"relative", overflow:"hidden",
      background: `radial-gradient(ellipse 80% 70% at 50% 38%, ${product.color}30 0%, ${product.color}10 45%, transparent 75%)`,
    }}>
      {product.stock === 0 && (
        <div style={{ position:"absolute", top: compact ? 32 : 52, left: compact ? 8 : 14, background:"#EF444495", color:"#fff", fontSize: compact ? 8 : 10, fontWeight:700, padding: compact ? "2px 7px" : "3px 10px", borderRadius:10, zIndex:6 }}>
          Rupture
        </div>
      )}
      <motion.img src={product.img} alt={product.name}
        whileHover={{ scale: 1.07 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        style={{ width:"100%", height:"100%", objectFit:"contain", padding: compact ? "12px 8px" : "22px 16px", filter:"drop-shadow(0 14px 22px rgba(0,0,0,0.20))" }}
        onError={e => { e.target.src = "/product-vitres.png"; }}
      />

      {/* Prix flottant */}
      {/* Prix flottant : boutique uniquement */}
      {isShop && (
        <div style={{
          position:"absolute", bottom: compact ? 8 : 14, right: compact ? 8 : 14,
          background:`linear-gradient(135deg, ${product.color}, ${product.color}cc)`, color:"#fff",
          fontSize: compact ? 10 : 13, fontWeight:800, padding: compact ? "4px 8px" : "6px 12px",
          borderRadius: compact ? 10 : 14, boxShadow:`0 6px 18px ${product.color}55`,
          fontFamily:"'Poppins', sans-serif", whiteSpace:"nowrap",
        }}>
          {product.price.toFixed(compact ? 2 : 3)} DT
        </div>
      )}
    </div>

    {/* Infos sous l'image, sur fond blanc plein avec barre d'accent */}
    <div style={{ padding: compact ? "8px 10px 10px" : "14px 18px 18px", position:"relative" }}>
      <p style={{ fontSize: compact ? 9 : 11, fontWeight:600, color:product.color, fontFamily:"'Rubik', sans-serif", margin:0, marginBottom:3, letterSpacing:".04em", textTransform:"uppercase" }}>
        {product.subtitle}
      </p>
      <h3 style={{ fontSize: compact ? 12 : 17, fontWeight:800, color:C.navy, fontFamily:"'Raleway', sans-serif", margin:0, lineHeight:1.25, overflow:"hidden", textOverflow:"ellipsis", whiteSpace: compact ? "nowrap" : "normal" }}>
        {product.name}
      </h3>
    </div>
  </motion.div>
);

const C = {
  navy:     "#272F67",
  magenta:  "#E7398B",
  rose:     "#EE81B1",
  roseLight:"#F6CFE2",
  lavender: "#DDDEE8",
  offwhite: "#FAFAFD",
  banner:   "#d8e8f6",
  wait : "#fafafc",
};

// ── Petite carte produit (mobile) : image, nom, prix ──────────
const MiniProductCard = ({ product, onSelect }) => (
  <motion.div
    onClick={() => onSelect(product)}
    whileTap={{ scale: 0.96 }}
    style={{ flex: "0 0 auto", width: "min(22vw, 92px)", cursor: "pointer", textAlign: "center" }}
  >
    <div style={{
      aspectRatio: "1 / 1", borderRadius: 14, overflow: "hidden",
      background: `${product.color}14`, border: `1px solid ${product.color}40`,
      display: "flex", alignItems: "center", justifyContent: "center",
    }}>
      <img
        src={product.img}
        alt={product.name}
        onError={e => { e.target.src = "/product-vitres.png"; }}
        style={{ width: "100%", height: "100%", objectFit: "contain", padding: 6, boxSizing: "border-box" }}
      />
    </div>

    <p style={{
      margin: "6px 0 0", fontSize: 10, fontWeight: 700, lineHeight: 1.25, color: C.navy,
      fontFamily: "'Raleway', sans-serif",
      display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden",
    }}>
      {product.name}
    </p>

    {product.stock === 0 ? (
      <p style={{ margin: "2px 0 0", fontSize: 10, fontWeight: 600, color: "#EF4444", fontFamily: "'Poppins', sans-serif" }}>
        Rupture
      </p>
    ) : isShop && (
      <p style={{ margin: "2px 0 0", fontSize: 10, fontWeight: 600, color: C.magenta, fontFamily: "'Poppins', sans-serif" }}>
        {product.price.toFixed(2)} DT
      </p>
    )}
  </motion.div>
);

// ── 6 Catégories personnalisées ───────────────────────────────
const CUSTOM_CATEGORIES = [
  {
    id: "cuisine",
    match: ["cuisine"],
    label: "Cuisine",
    sub: "Nettoyants & dégraissants",
    image: "/categories/cat-cuisine.jpg",
    gradient: ["#FFF3E0", "#FFE0B2"],
    accent: "#FF9800",
  },
  {
    id: "sanitaire",
    match: ["sanitaire","salle de bain"],
    label: "Sanitaire",
    sub: "WC, lavabos & douches",
    image: "/categories/cat-sanitaire.jpg",
    gradient: ["#E8F5E9", "#C8E6C9"],
    accent: "#43A047",
  },
  {
    id: "vitres",
    match: ["vitre"],
    label: "Vitres",
    sub: "Vitres & surfaces vitrées",
    image: "/categories/cat-vitre.jpg",
    gradient: ["#E3F2FD", "#BBDEFB"],
    accent: "#1E88E5",
  },
  {
    id: "sols",
    match: ["sol","surface","parquet","carrelage"],
    label: "Sols & Surfaces",
    sub: "Parquets, carrelages & moquettes",
    image: "/categories/cat-sols.jpg",
    gradient: ["#F5F5F5", "#E0E0E0"],
    accent: "#616161",
  },
  {
    id: "auto",
    match: ["tissu","voiture","auto"],
    label: "Tissu",
    sub: "Canapés, tapis & textiles",
    image: "/categories/cat-maison.jpg",
    gradient: ["#ECEDF5", "#DDDEE8"],
    accent: "#272F67",
  },
  {
    id: "desinfection",
    match: ["multi","desinfect","antibact"],
    label: "Multi-usage",
    sub: "Toutes surfaces",
    image: "/categories/cat-antitachess.png",
    gradient: ["#FCE4EC", "#F8BBD0"],
    accent: "#E91E63",
  },
];
// ── CSS mobile ────────────────────────────────────────────────
const MOBILE_CSS = `
  @keyframes products-marquee {
    from { transform: translateX(0); }
    to   { transform: translateX(-50%); }
  }
  @keyframes products-marquee-reverse {
    from { transform: translateX(-50%); }
    to   { transform: translateX(0); }
  }
  .marquee-track { will-change: transform; }
  .marquee-viewport:hover .marquee-track,
  .marquee-track:focus-within { animation-play-state: paused; }

  @media (max-width: 640px) {
    .hero-ctas        { flex-direction: row !important; align-items: center !important; justify-content: center !important; padding: 0 16px !important; gap: 8px !important; }
    .hero-ctas button { width: auto !important; font-size: 12px !important; padding: 9px 18px !important; }
    .feat-grid        { grid-template-columns: 1fr !important; }
    .usp-grid         { grid-template-columns: 1fr 1fr !important; gap: 20px !important; }
    .feat-header      { flex-direction: column !important; align-items: flex-start !important; gap: 14px !important; }
    .section-title h2 { font-size: 22px !important; }
    .cat-grid-custom  { grid-template-columns: repeat(2, 1fr) !important; gap: 12px !important; }
    .cat-img-zone     { height: 110px !important; }

    /* ── Section produits : bouton "Tout voir" minimisé ── */
    .tout-voir-btn    { padding: 5px 12px !important; font-size: 10px !important; border-width: 1px !important; }
    .products-section-inner-header { margin-bottom: 14px !important; }
  }
  /* ── Hero vidéo responsive ── */
  .hero-video { object-fit: cover; object-position: center center; }

  /* Ordinateur : plein écran (svh = hauteur visible réelle) */
  @media (min-width: 1024px) {
    @supports (height: 100svh) { .hero-section { height: 100svh !important; } }
  }
  /* Très grand écran : hauteur plafonnée */
  @media (min-width: 1600px) {
    .hero-section { max-height: 980px !important; }
  }
  /* Paysage (téléphone ou tablette couché) : la vidéo remplit l'écran */
  @media (orientation: landscape) and (max-width: 1023px) {
    .hero-section { height: 100vh !important; min-height: 320px !important; max-height: none !important; padding-top: 0 !important; align-items: flex-end !important; padding-bottom: 24px !important; }
    @supports (height: 100svh) { .hero-section { height: 100svh !important; } }
  }

  /* Portrait (téléphone / tablette) : la vidéo s'affiche EN ENTIER, sans rognage.
     Elle garde son vrai format (--hero-ratio, lu dans la vidéo) ; les boutons passent dessous. */
  @media (orientation: portrait) and (max-width: 1023px) {
    .hero-section {
      height: auto !important; min-height: 0 !important; max-height: none !important;
      flex-direction: column !important; justify-content: flex-start !important; align-items: stretch !important;
      padding: 84px 0 64px !important;
    }
    .hero-video {
      position: relative !important; inset: auto !important;
      width: 100% !important; height: auto !important;
      aspect-ratio: var(--hero-ratio, 16 / 9) !important;
      object-fit: contain !important;
    }
    .hero-ctas { margin-top: 22px !important; }
  }

  @media (max-width: 375px) {
    .hero-ctas        { padding: 0 12px !important; gap: 6px !important; }
    .hero-ctas button { font-size: 11px !important; padding: 8px 14px !important; }
    .cat-grid-custom  { grid-template-columns: repeat(2, 1fr) !important; gap: 10px !important; }
    .cat-img-zone     { height: 90px !important; }
  }
/* Desktop */
.hero-buttons-position {
  top: 70% !important;
}

/* Tablette et mobile */
@media (max-width: 1023px) {
  .hero-buttons-position {
    top: 68% !important;
    padding: 0 12px;
  }
}

/* Petit téléphone */
@media (max-width: 375px) {
  .hero-buttons-position {
    top: 65% !important;
  }

  .hero-buttons-position .hero-ctas {
    gap: 6px !important;
  }
}
`;

let _injected = false;
const injectMobileCSS = () => {
  if (_injected || typeof document === "undefined") return;
  const style = document.createElement("style");
  style.textContent = MOBILE_CSS;
  document.head.appendChild(style);
  _injected = true;
};

// ── Hero Section ─────────────────────────────────────────────
const HeroSection = ({ navigate }) => {
  injectMobileCSS();
  const heroRef = useRef(null);
  const videoRef = useRef(null);
  const { scrollY } = useScroll();
  const parallaxY   = useTransform(scrollY, [0, 500], [0, -80]);
  const heroOpacity = useTransform(scrollY, [0, 320], [1, 0]);

  // Lecture fiable sur mobile (iOS / Android exigent « muted » posé en propriété),
  // et pause si l'utilisateur a demandé de réduire les animations.
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = true;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { v.pause(); return; }
    v.play().catch(() => {});
  }, []);

  return (
    <section ref={heroRef} className="hero-section" style={{
      position: "relative", height: "100vh", minHeight: 480, overflow: "hidden",
      display: "flex", alignItems: "center", justifyContent: "center",
      paddingTop: 96, background: "#000",
    }}>
      <video ref={videoRef} autoPlay muted loop playsInline preload="auto" disablePictureInPicture aria-hidden="true" className="hero-video"
        onLoadedMetadata={(e) => {
          const { videoWidth: w, videoHeight: h } = e.currentTarget;
          if (w && h) heroRef.current?.style.setProperty("--hero-ratio", `${w} / ${h}`);
        }} style={{
        position: "absolute", inset: 0, width: "100%", height: "100%",
        objectFit: "cover", objectPosition: "center center", zIndex: 0,
      }}>
        <source src="/app.mp4" type="video/mp4" />
      </video>
      <div style={{
        position: "absolute", inset: 0,
        zIndex: 1, pointerEvents: "none",
      }} />
<motion.div
  className="hero-buttons-position"
  style={{
    y: parallaxY,
    opacity: heroOpacity,
    position: "absolute",
    zIndex: 2,
    width: "100%",
top: "70%",
    left: 0,
    transform: "translateY(-50%)",
  }}
>
  <div
    className="hero-ctas"
    style={{
      display: "flex",
      gap: 14,
      justifyContent: "center",
      flexWrap: "wrap",
    }}
  >
    <motion.button
      onClick={() => navigate("products")}
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.3, duration: 0.6, ease: [.22, .61, .36, 1] }}
      style={{
        background: `linear-gradient(135deg, ${C.magenta}, #c42a76)`,
        color: "#fff",
        border: "none",
        cursor: "pointer",
        padding: "15px 34px",
        borderRadius: 50,
        fontSize: 15,
        fontWeight: 700,
        fontFamily: "'Poppins', sans-serif",
        boxShadow: `0 8px 32px ${C.magenta}66`,
        letterSpacing: ".01em",
      }}
      whileHover={{ scale: 1.05, y: -2 }}
      whileTap={{ scale: 0.97 }}
    >
      Voir les produits →
    </motion.button>

    <motion.button
      onClick={() => navigate("about")}
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.45, duration: 0.6, ease: [.22, .61, .36, 1] }}
      style={{
        background: "rgba(255,255,255,.15)",
        backdropFilter: "blur(10px)",
        WebkitBackdropFilter: "blur(10px)",
        color: "#fff",
        border: "1.5px solid rgba(255,255,255,.4)",
        cursor: "pointer",
        padding: "15px 34px",
        borderRadius: 50,
        fontSize: 15,
        fontWeight: 600,
        fontFamily: "'Poppins', sans-serif",
      }}
      whileHover={{ scale: 1.04, background: "rgba(255,255,255,.25)" }}
      whileTap={{ scale: 0.97 }}
    >
      En savoir plus
    </motion.button>
  </div>
</motion.div>
      <svg style={{ position: "absolute", bottom: -1, left: 0, right: 0, width: "100%", pointerEvents: "none", zIndex: 3 }}
        viewBox="0 0 1440 80" fill="none" preserveAspectRatio="none">
        <path d="M0,40 C360,80 1080,0 1440,40 L1440,80 L0,80 Z" fill={C.offwhite} />
      </svg>
    </section>
  );
};

// ── Section Produits (extrait juste après le hero) ────────────
// Desktop : un seul bandeau défilant avec toutes les cartes.
// Mobile   : une seule ligne de petites cartes (image, nom, prix).
const ProductsPreviewSection = ({ navigate, products, loading }) => {
  const favorites = useAppStore((s) => s.favorites || []);
  const toggleFavorite = useAppStore((s) => s.toggleFavorite);
  const isFavorite = (id) => favorites.includes(id);
  const handleToggle = (product) => toggleFavorite(product);
  const isMobile = useIsMobile(640);

  const loadingDB = loading;

  // ── Desktop : un seul bandeau, tous les produits ──
  const marqueeProducts = products.length > 0 ? [...products, ...products] : [];
  const marqueeDuration = Math.max(products.length * 4.5, 18);

  // ── Mobile : même liste, défilement un peu plus rapide ──
  const mobileDuration = Math.max(products.length * 3, 14);

  return (
    <div
      className="products-section"
      style={{
        // Fond distinct de la page Produits : mesh gradient aux couleurs de la marque,
        // pas d'image ni de background-attachment fixed.
//         background: `
//           radial-gradient(ellipse 60% 50% at 8% 8%,   ${C.magenta}22 0%, transparent 65%),
//           radial-gradient(ellipse 55% 55% at 95% 12%, ${C.rose}2a    0%, transparent 60%),
//           radial-gradient(ellipse 60% 60% at 90% 95%, ${C.navy}1c   0%, transparent 65%),
//           radial-gradient(ellipse 55% 50% at 5% 95%,  ${C.lavender}55 0%, transparent 60%),
//           ${C.offwhite}
//         `,
        padding: isMobile ? "28px 0 36px" : "48px 0 60px",
        position: "relative",
        overflow: "hidden",
      }}
    >
      <div className="container" style={{ padding: "0 20px", position: "relative", zIndex: 2 }}>

        {/* Header avec titre + CTA */}
        <div className="products-section-inner-header" style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-end", marginBottom:24, flexWrap:"wrap", gap:12 }}>
          <SectionTitle title="Nos Produits" sub={loadingDB ? "Chargement…" : `${products.length} produit${products.length !== 1 ? "s" : ""}`} noMargin />
          <motion.button
            className="tout-voir-btn"
            onClick={() => navigate("products")}
            style={{ background:"none", border:`1.5px solid ${C.navy}`, color:C.navy, cursor:"pointer", padding:"8px 18px", borderRadius:50, fontSize:12, fontWeight:600, fontFamily:"'Poppins', sans-serif", whiteSpace:"nowrap", flexShrink:0 }}
            whileHover={{ background:C.navy, color:"#fff" }}>
            Tout voir →
          </motion.button>
        </div>

        {isMobile ? (
          // ── MOBILE : une seule ligne de petites cartes ──
          <div className="marquee-viewport" style={{ position: "relative", overflow: "hidden" }}>
            <div style={{ position:"absolute", top:0, bottom:0, left:0, width:24, background:`linear-gradient(to right, ${C.wait}, transparent)`, zIndex:3, pointerEvents:"none" }} />
            <div style={{ position:"absolute", top:0, bottom:0, right:0, width:24, background:`linear-gradient(to left, ${C.wait}, transparent)`, zIndex:3, pointerEvents:"none" }} />
            <div
              className="marquee-track"
              style={{
                display: "flex", width: "max-content",
                animation: `products-marquee ${mobileDuration}s linear infinite`,
                paddingBottom: 6, paddingTop: 6,
              }}
            >
              {marqueeProducts.map((p, i) => (
                // marge à droite (et non "gap") pour que la boucle reste fluide
                <div key={`${p.id}-${i}`} style={{ marginRight: 10 }}>
                  <MiniProductCard product={p} onSelect={(product) => navigate("detail", product.id)} />
                </div>
              ))}
            </div>
          </div>
        ) : (
          // ══════════════════════════════════════════════════
          // ── DESKTOP : un seul bandeau, toutes les cartes ──
          // ══════════════════════════════════════════════════
          <div className="marquee-viewport" style={{ position: "relative", overflow: "hidden", maxWidth: "1380px", margin: "0 auto", padding: "0 24px" }}>
            <div style={{ position:"absolute", top:0, bottom:0, left:0, width:40, background:`linear-gradient(to right, ${C.wait}, transparent)`, zIndex:3, pointerEvents:"none" }} />
            <div style={{ position:"absolute", top:0, bottom:0, right:0, width:40, background:`linear-gradient(to left, ${C.wait}, transparent)`, zIndex:3, pointerEvents:"none" }} />

            <div
              className="marquee-track"
              style={{
                display: "flex", gap: 18, width: "max-content",
                animation: `products-marquee ${marqueeDuration}s linear infinite`,
                paddingBottom: 18,
                paddingTop: 18,
              }}
            >
              {marqueeProducts.map((p, i) => (
                <ProductShowcaseCard
                  key={`${p.id}-${i}`}
                  product={p}
                  onSelect={(product) => navigate("detail", product.id)}
                  isFavorite={isFavorite(p.id)}
                  onToggleFavorite={handleToggle}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const CAT_OVERLAYS = {
  cuisine:     { from: "rgba(255,152,0,0.72)",   to: "rgba(255,193,7,0.45)",   label: "#fff" },
  sanitaire:   { from: "rgba(67,160,71,0.72)",   to: "rgba(129,199,132,0.45)", label: "#fff" },
  vitres:      { from: "rgba(30,136,229,0.72)",  to: "rgba(100,181,246,0.45)", label: "#fff" },
  sols:        { from: "rgba(97,97,97,0.75)",    to: "rgba(189,189,189,0.45)", label: "#fff" },
auto: {
  from: "rgba(255,255,255,0.78)",
  to: "rgba(240,240,240,0.42)",
  label: "rgba(39,47,103,1)",
  subColor: "rgba(39,47,103,1)",
  titleColor: "rgba(39,47,103,1)",  // ← ajoute ça
},
desinfection:{ from: "rgba(233,30,99,0.72)",   to: "rgba(248,187,208,0.45)", label: "#fff" },
};

// ── Category Card ─────────────────────────────────────────────
const CategoryCard = ({ cat, index, onSelect, active, count }) => {
  const [hovered, setHovered] = useState(false);
  const overlay = CAT_OVERLAYS[cat.id] || CAT_OVERLAYS.desinfection;

  return (
    <motion.button
      onClick={() => onSelect(cat)}
      aria-pressed={active}
      onHoverStart={() => setHovered(true)}
      onHoverEnd={() => setHovered(false)}
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ delay: index * 0.08, type: "spring", stiffness: 240, damping: 22 }}
      whileHover={{ y: -6, transition: { duration: 0.2 } }}
      whileTap={{ scale: 0.97 }}
      style={{
        background: "#fff",
        border: `1.5px solid ${active ? cat.accent : hovered ? cat.accent + "55" : C.lavender}`,
        borderRadius: 20,
        padding: 0,
        cursor: "pointer",
        display: "flex",
        flexDirection: "column",
        alignItems: "stretch",
        overflow: "hidden",
        position: "relative",
        width: "100%",
        boxShadow: hovered || active
          ? `0 16px 40px ${cat.accent}33`
          : "0 2px 12px rgba(39,47,103,.07)",
        transition: "box-shadow 0.35s ease, border-color 0.3s ease",
        textAlign: "left",
      }}
    >
      {/* ── Zone image ── */}
      <div className="cat-img-zone" style={{
        width: "100%", height: 160,
        position: "relative", overflow: "hidden",
        background: `linear-gradient(145deg, ${cat.gradient[0]} 0%, ${cat.gradient[1]} 100%)`,
      }}>

        {/* Image avec zoom */}
        <motion.img
          src={cat.image}
          alt={cat.label}
          animate={{ scale: hovered ? 1.08 : 1 }}
          transition={{ duration: 0.45, ease: "easeOut" }}
          style={{
            width: "100%", height: "100%",
            objectFit: "cover", objectPosition: "center",
            display: "block",
          }}
        />

        {/* ── Overlay couleur PERMANENT (toujours visible) ── */}
        <div style={{
          position: "absolute", inset: 0,
          background: `linear-gradient(
            160deg,
            ${overlay.from} 0%,
            ${overlay.to}   55%,
            rgba(0,0,0,0.10) 100%
          )`,
          zIndex: 2,
          transition: "opacity 0.35s ease",
          opacity: hovered ? 0.75 : 0.88,
        }} />

        {/* ── Texte centré sur l'image ── */}
        <div style={{
          position: "absolute", inset: 0,
          zIndex: 3,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "12px",
        }}>
          <motion.span
            animate={{ y: hovered ? -4 : 0, scale: hovered ? 1.05 : 1 }}
            transition={{ duration: 0.25 }}
            style={{
              color: overlay.titleColor || overlay.label,
              fontSize: 17,
              fontWeight: 700,
              fontFamily: "'Raleway', system-ui, sans-serif",
              textShadow: "0 2px 8px rgba(0,0,0,0.22)",
              letterSpacing: ".02em",
              textAlign: "center",
              display: "block",
            }}
          >
            {cat.label}
          </motion.span>

          <motion.span
            animate={{ opacity: hovered ? 1 : 0.7, y: hovered ? 2 : 0 }}
            transition={{ duration: 0.25 }}
            style={{
              color: overlay.subColor || overlay.from.replace(/[\d.]+\)$/, "1)"),
              fontSize: 10,
              fontWeight: 500,
              fontFamily: "'Rubik', system-ui, sans-serif",
              marginTop: 4,
              textAlign: "center",
              textShadow: "0 1px 4px rgba(0,0,0,0.18)",
              background: "rgba(255,255,255,0.18)",
              borderRadius: 20,
              padding: "2px 8px",
            }}
          >
            {cat.sub}
          </motion.span>

          <motion.div
            animate={{ opacity: hovered ? 1 : 0, y: hovered ? 6 : 14 }}
            transition={{ duration: 0.25, delay: hovered ? 0.05 : 0 }}
            style={{
              marginTop: 10,
              padding: "5px 14px",
              borderRadius: 50,
              background: "rgba(255,255,255,0.22)",
              border: `1px solid ${overlay.label}88`,
              backdropFilter: "blur(6px)",
              color: overlay.label,
              fontSize: 10,
              fontWeight: 600,
              fontFamily: "'Rubik', system-ui, sans-serif",
              letterSpacing: ".04em",
              display: "flex", alignItems: "center", gap: 4,
            }}
          >
            {`Voir les produits${count ? ` (${count})` : ""}`}
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>
            </svg>
          </motion.div>
        </div>

        {/* Point décoratif */}
        <div style={{
          position: "absolute", top: 10, right: 10,
          width: 7, height: 7, borderRadius: "50%",
          background: overlay.label,
          opacity: 0.7,
          zIndex: 4,
        }} />
      </div>

      {/* ── Bas de carte ── */}
      <motion.div
        animate={{ background: hovered ? `${cat.accent}0D` : "#fff" }}
        transition={{ duration: 0.3 }}
        style={{ padding: "12px 16px 14px", borderTop: `2px solid ${overlay.from}` }}
      >
        <motion.div
          transition={{ duration: 0.25 }}
          style={{
            fontSize: 13,
            fontWeight: 700,
            fontFamily: "'Raleway', system-ui, sans-serif",
            marginBottom: 3,
            color: overlay.subColor || overlay.from.replace(/[\d.]+\)$/, "1)"),
          }}
        >
          {cat.label}
        </motion.div>

        <div style={{
          fontSize: 11,
          color: overlay.subColor || overlay.from.replace(/[\d.]+\)$/, "1)"),
          fontFamily: "'Rubik', system-ui, sans-serif",
          fontWeight: 400,
          lineHeight: 1.4,
        }}>
          {cat.sub}
        </div>
      </motion.div>

      {/* Barre bas */}
      <motion.div
        animate={{ scaleX: hovered ? 1 : 0 }}
        transition={{ duration: 0.3 }}
        style={{
          position: "absolute", bottom: 0, left: 0, right: 0,
          height: 3,
          background: `linear-gradient(90deg, ${overlay.from}, ${overlay.to})`,
          transformOrigin: "left",
        }}
      />
    </motion.button>
  );
};


// ── Popup : produits de la catégorie sélectionnée ─────────────
const CategoryProducts = ({ cat, products, loading, navigate, onClose }) => {
  const isMobile = useIsMobile(640);
  const favorites = useAppStore((s) => s.favorites || []);
  const toggleFavorite = useAppStore((s) => s.toggleFavorite);

  // Échap pour fermer + blocage du scroll de la page derrière
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onClick={onClose}
      style={{
        position: "fixed", inset: 0, zIndex: 1000, background: "rgba(20,24,60,0.55)",
        backdropFilter: "blur(4px)", WebkitBackdropFilter: "blur(4px)",
        display: "flex", alignItems: "center", justifyContent: "center", padding: isMobile ? 12 : 24,
      }}
    >
      <motion.div
        role="dialog" aria-modal="true" aria-label={`Produits ${cat.label}`}
        initial={{ opacity: 0, y: 30, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 30, scale: 0.96 }}
        transition={{ type: "spring", stiffness: 260, damping: 26 }}
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%", maxWidth: 760, maxHeight: "88vh", overflowY: "auto",
          padding: isMobile ? "18px 12px 22px" : "26px 28px 32px", borderRadius: 24,
          background: `linear-gradient(145deg, ${cat.gradient[0]}, #ffffff 60%)`,
          border: `1.5px solid ${cat.accent}44`, boxShadow: `0 24px 70px ${cat.accent}44`,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 18 }}>
          <div>
            <h3 style={{ margin: 0, fontFamily: "'Raleway', system-ui, sans-serif", fontSize: isMobile ? 18 : 22, color: C.navy }}>
              {cat.label}
            </h3>
            <p style={{ margin: "2px 0 0", fontFamily: "'Rubik', system-ui, sans-serif", fontSize: 12, color: cat.accent, fontWeight: 500 }}>
              {loading ? "Chargement…" : `${products.length} produit${products.length !== 1 ? "s" : ""} · ${cat.sub}`}
            </p>
          </div>
          <button onClick={onClose} aria-label="Fermer"
            style={{ background: cat.accent, border: "none", color: "#fff", cursor: "pointer", width: 32, height: 32, borderRadius: "50%", fontSize: 15, lineHeight: 1, flexShrink: 0 }}>
            ✕
          </button>
        </div>

        {products.length === 0 && !loading ? (
          <p style={{ textAlign: "center", color: "#8892B0", fontFamily: "'Rubik', system-ui, sans-serif", fontSize: 14, padding: "24px 0", margin: 0 }}>
            Aucun produit dans cette catégorie pour le moment.
          </p>
        ) : (
          <div style={{ display: "flex", flexWrap: "wrap", gap: isMobile ? 10 : 18, justifyContent: "center" }}>
            {products.map((p) => (
              <ProductShowcaseCard
                key={p.id}
                product={{ ...p, color: cat.accent }}
                hideBadge
                compact={isMobile}
                onSelect={(product) => { onClose(); navigate("detail", product.id); }}
                isFavorite={favorites.includes(p.id)}
                onToggleFavorite={() => toggleFavorite(p)}
              />
            ))}
          </div>
        )}

        <div style={{ textAlign: "center", marginTop: 20 }}>
          <button onClick={() => { onClose(); navigate("products"); }}
            style={{ background: "none", border: `1.5px solid ${C.navy}`, color: C.navy, cursor: "pointer", padding: "7px 18px", borderRadius: 50, fontSize: 12, fontWeight: 600, fontFamily: "'Poppins', sans-serif" }}>
            Tous les produits →
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};

// ── HomePage ──────────────────────────────────────────────────
const HomePage = () => {
  const navigate = useAppStore((s) => s.navigate);
  const { products, loading } = useProducts();
  const [activeCat, setActiveCat] = useState(null);

  const productsByCat = Object.fromEntries(
    CUSTOM_CATEGORIES.map((c) => [c.id, products.filter((p) => categoryOf(p) === c.id)])
  );
  const selectedCat = CUSTOM_CATEGORIES.find((c) => c.id === activeCat) || null;

  const handleSelectCat = (cat) => setActiveCat(cat.id);
  const closeCat = useCallback(() => setActiveCat(null), []);

  return (
    <div>
      <HeroSection navigate={navigate} />

      {/* ── Produits (juste après la bannière, avant les catégories) ── */}
      <ProductsPreviewSection navigate={navigate} products={products} loading={loading} />

      {/* ── Catégories ───────────────────────────────────────── */}
      <section style={{ padding: "56px 0 52px", background: C.offwhite }}>
        <div className="container" style={{ padding: "0 20px" }}>

          {/* Header avec CTA */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 32 ,}}>
            <SectionTitle  title="Nos catégories"   noMargin />
            <motion.button
              className="tout-voir-btn"
              onClick={() => navigate("products")}
              style={{ background: "none", border: `1.5px solid ${C.navy}`, color: C.navy, cursor: "pointer", padding: "8px 18px", borderRadius: 50, fontSize: 12, fontWeight: 600, fontFamily: "'Poppins', sans-serif", whiteSpace: "nowrap", flexShrink: 0 }}
              whileHover={{ background: C.navy, color: "#fff" }}>
              Tout voir →
            </motion.button>
          </div>

          {/* Grille 3 colonnes desktop / 2 colonnes mobile */}
          <div
            className="cat-grid-custom"
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, 1fr)",
              gap: 16,
            }}
          >
            {CUSTOM_CATEGORIES.map((cat, i) => (
              <CategoryCard
                key={cat.id} cat={cat} index={i}
                onSelect={handleSelectCat}
                active={activeCat === cat.id}
                count={productsByCat[cat.id].length}
              />
            ))}
          </div>

          {/* Popup des produits de la catégorie sélectionnée */}
          <AnimatePresence>
            {selectedCat && (
              <CategoryProducts
                key={selectedCat.id}
                cat={selectedCat}
                products={productsByCat[selectedCat.id]}
                loading={loading}
                navigate={navigate}
                onClose={closeCat}
              />
            )}
          </AnimatePresence>

        </div>
      </section>

      {/* ── Produits vedettes ────────────────────────────────── */}

      {/* ── USP Banner ───────────────────────────────────────── */}

    </div>
  );
};

const SectionTitle = ({ title, sub }) => (
  <div className="section-title">
    <h2 style={{
      fontFamily: "'Raleway', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
      fontSize: 28, color: C.navy, marginBottom: 4, lineHeight: 1.2,
    }}>{title}</h2>
    {sub && <p style={{
      fontFamily: "'Rubik', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
      color: C.magenta,
      fontSize: 14,
      fontWeight: 400,
    }}>{sub}</p>}
  </div>
);

export default HomePage;