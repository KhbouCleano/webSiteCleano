// src/admin/pages/AdminCategories.jsx
import { useState, useEffect, useCallback } from "react";
import * as api from "../api/categoryApi";

const C = { navy: "#1B2559", magenta: "#E7398B", lavender: "#E8EAF6", muted: "#8892B0", white: "#FFFFFF", red: "#DC2626" };

const btn = (bg, color, border = bg) => ({
  padding: "8px 14px", borderRadius: 10, border: `1px solid ${border}`, background: bg, color,
  fontSize: 12, fontWeight: 700, fontFamily: "inherit", cursor: "pointer",
});
const primary = btn(C.magenta, C.white);
const secondary = btn(C.white, C.navy, C.lavender);
const input = {
  width: "100%", boxSizing: "border-box", padding: "10px 12px", borderRadius: 10,
  border: `1px solid ${C.lavender}`, fontSize: 13, fontFamily: "inherit", marginBottom: 12,
};

// Les 6 catégories du site. Mêmes noms, couleurs et classement que HomePage.jsx :
// si vous modifiez l'un des deux fichiers, modifiez aussi l'autre.
const CATEGORIES = [
  { key: "cuisine",      label: "Cuisine",         sub: "Nettoyants & dégraissants",       color: "#FF9800", match: ["cuisine"] },
  { key: "sanitaire",    label: "Sanitaire",       sub: "WC, lavabos & douches",           color: "#43A047", match: ["sanitaire", "salle de bain"] },
  { key: "vitres",       label: "Vitres",          sub: "Vitres & surfaces vitrées",       color: "#1E88E5", match: ["vitre"] },
  { key: "sols",         label: "Sols & Surfaces", sub: "Parquets, carrelages & moquettes", color: "#616161", match: ["sol", "surface", "parquet", "carrelage"] },
  { key: "auto",         label: "Tissu",           sub: "Canapés, tapis & textiles",       color: "#272F67", match: ["tissu", "voiture", "auto"] },
  { key: "desinfection", label: "Multi-usage",     sub: "Toutes surfaces",                 color: "#E91E63", match: ["multi", "desinfect", "antibact"] },
];

const NAME_RULES = [
  ["auto",         /tissu/],
  ["vitres",       /vitre/],
  ["sols",         /\bsols?\b/],
  ["sanitaire",    /sanitaire|calcaire|\bwc\b/],
  ["cuisine",      /vaisselle|degraissant|cuisine/],
  ["desinfection", /tache|multi/],
];

const norm = s => (s || "").toString().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
const matches = (name, cat) => cat.match.some(k => norm(name).includes(norm(k)));

// La catégorie enregistrée en base d'abord, sinon le nom du produit
const categoryOf = p => {
  const fromDb = p.category_name && CATEGORIES.find(c => matches(p.category_name, c));
  return fromDb ? fromDb.key : NAME_RULES.find(([, rule]) => rule.test(norm(p.name)))?.[0] ?? null;
};

const Modal = ({ title, onClose, children }) => (
  <div onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 300, background: "rgba(10,15,40,0.6)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
    <div onClick={e => e.stopPropagation()} style={{ width: "100%", maxWidth: 460, maxHeight: "85vh", overflowY: "auto", background: C.white, borderRadius: 18, padding: 24 }}>
      <h3 style={{ margin: "0 0 16px", color: C.navy, fontSize: 17 }}>{title}</h3>
      {children}
    </div>
  </div>
);

export default function AdminCategories() {
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [target, setTarget] = useState(null); // catégorie qui reçoit des produits
  const [selected, setSelected] = useState([]);
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    try {
      const [c, p] = await Promise.all([api.getCategories(), api.getProducts()]);
      setCategories(c);
      setProducts(p.filter(x => x.name && x.name.trim().toLowerCase() !== "pd"));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Exécute une action serveur, puis recharge la liste
  const run = async (action, after) => {
    setSaving(true);
    setError("");
    try {
      await action();
      after?.();
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  // Catégorie de la base qui correspond à l'une des 6 (nécessaire pour enregistrer)
  const dbCategory = cat =>
    categories.find(c => norm(c.name) === norm(cat.label)) ?? categories.find(c => matches(c.name, cat));

  const openProducts = cat => { setError(""); setSelected([]); setSearch(""); setTarget(cat); };
  const toggle = id => setSelected(s => (s.includes(id) ? s.filter(x => x !== id) : [...s, id]));
  const labelOf = p => CATEGORIES.find(c => c.key === categoryOf(p))?.label ?? "Sans catégorie";

  const available = target
    ? products.filter(p => categoryOf(p) !== target.key && norm(p.name).includes(norm(search)))
    : [];
  const unclassified = products.filter(p => !categoryOf(p));

  const errorBox = error && (
    <div style={{ background: "#FEE2E2", color: C.red, padding: "10px 14px", borderRadius: 10, fontSize: 13, marginBottom: 16 }}>{error}</div>
  );

  return (
    <>
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ margin: 0, color: C.navy, fontSize: 22 }}>Gestion des catégories</h1>
        <p style={{ margin: "4px 0 0", color: C.muted, fontSize: 13 }}>{CATEGORIES.length} catégories</p>
      </div>

      {!target && errorBox}
      {loading && <p style={{ color: C.muted }}>Chargement…</p>}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 16 }}>
        {CATEGORIES.map(cat => {
          const items = products.filter(p => categoryOf(p) === cat.key);
          const ready = Boolean(dbCategory(cat));
          return (
            <div key={cat.key} style={{ background: C.white, border: `1px solid ${C.lavender}`, borderTop: `5px solid ${cat.color}`, borderRadius: 16, padding: 18, display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ fontWeight: 800, color: cat.color, fontSize: 16 }}>{cat.label}</div>
              <div style={{ color: C.muted, fontSize: 12 }}>{cat.sub}</div>
              <div style={{ color: C.navy, fontSize: 12, fontWeight: 700 }}>{items.length} produit(s)</div>
              {items.map(p => (
                <div key={p.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 8px", borderRadius: 10, background: `${cat.color}14`, fontSize: 12, color: C.navy }}>
                  {p.image && <img src={p.image} alt="" style={{ width: 32, height: 40, objectFit: "contain" }} />}
                  <span>{p.name}</span>
                </div>
              ))}
              <button
                style={{ ...btn(cat.color, C.white), marginTop: "auto", ...(!ready && { opacity: 0.4, cursor: "not-allowed" }) }}
                disabled={!ready}
                onClick={() => openProducts(cat)}
              >Ajouter des produits</button>
              {!ready && !loading && <div style={{ color: C.muted, fontSize: 11 }}>Catégorie introuvable dans la base</div>}
            </div>
          );
        })}
      </div>

      {unclassified.length > 0 && (
        <p style={{ color: C.muted, fontSize: 12, marginTop: 16 }}>Sans catégorie : {unclassified.map(p => p.name).join(", ")}</p>
      )}

      {target && (
        <Modal title={`Ajouter des produits à « ${target.name} »`} onClose={() => setTarget(null)}>
          {errorBox}
          <input style={input} placeholder="Rechercher un produit…" value={search} onChange={e => setSearch(e.target.value)} />
          {available.length === 0 && <p style={{ color: C.muted, fontSize: 13 }}>Aucun produit à ajouter.</p>}
          {available.map(p => (
            <label key={p.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 0", borderBottom: `1px solid ${C.lavender}`, fontSize: 13, color: C.navy }}>
              <input type="checkbox" checked={selected.includes(p.id)} onChange={() => toggle(p.id)} />
              <span style={{ flex: 1 }}>{p.name}</span>
              <span style={{ color: C.muted, fontSize: 11 }}>{labelOf(p)}</span>
            </label>
          ))}
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 16 }}>
            <button style={secondary} onClick={() => setTarget(null)}>Annuler</button>
            <button style={primary} disabled={saving || !selected.length} onClick={() => run(() => api.assignProducts(dbCategory(target).id, selected), () => setTarget(null))}>
              Ajouter ({selected.length})
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}