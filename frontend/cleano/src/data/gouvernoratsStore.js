// src/data/gouvernoratsStore.js
//
// Petit "store" persistant (localStorage) pour gérer les gouvernorats
// et leurs points de vente. Utilisé par :
//   - src/admin/pages/AdminGouvernorats.jsx
//   - src/admin/pages/AdminPointsVente.jsx
//
// Chaque écriture déclenche un CustomEvent "gouvernorats-updated" sur window,
// que les deux pages écoutent pour se resynchroniser automatiquement.

const STORAGE_KEY = "cleano_gouvernorats";

// ── Données par défaut (premier lancement) ─────────────────────
const DEFAULT_DATA = [
  {
    id: "gov-tunis",
    name: "Tunis",
    points: [
      { id: "pt-1", ville: "Tunis Centre", adresse: "Avenue Habib Bourguiba", tel: "(+216) 71 000 000" },
    ],
  },
  { id: "gov-ariana", name: "Ariana", points: [] },
  { id: "gov-ben-arous", name: "Ben Arous", points: [] },
  { id: "gov-manouba", name: "Manouba", points: [] },
  { id: "gov-nabeul", name: "Nabeul", points: [] },
  { id: "gov-zaghouan", name: "Zaghouan", points: [] },
  { id: "gov-bizerte", name: "Bizerte", points: [] },
  { id: "gov-beja", name: "Béja", points: [] },
  { id: "gov-jendouba", name: "Jendouba", points: [] },
  { id: "gov-le-kef", name: "Le Kef", points: [] },
  { id: "gov-siliana", name: "Siliana", points: [] },
  { id: "gov-sousse", name: "Sousse", points: [] },
  { id: "gov-monastir", name: "Monastir", points: [] },
  { id: "gov-mahdia", name: "Mahdia", points: [] },
  { id: "gov-sfax", name: "Sfax", points: [] },
  { id: "gov-kairouan", name: "Kairouan", points: [] },
  { id: "gov-kasserine", name: "Kasserine", points: [] },
  { id: "gov-sidi-bouzid", name: "Sidi Bouzid", points: [] },
  { id: "gov-gabes", name: "Gabès", points: [] },
  { id: "gov-medenine", name: "Médenine", points: [] },
  { id: "gov-tataouine", name: "Tataouine", points: [] },
  { id: "gov-gafsa", name: "Gafsa", points: [] },
  { id: "gov-tozeur", name: "Tozeur", points: [] },
  { id: "gov-kebili", name: "Kébili", points: [] },
];

// Marque que les 24 gouvernorats ont déjà été ajoutés dans ce navigateur
const SEED_KEY = "cleano_gouvernorats_24";

// ── Utils ───────────────────────────────────────────────────────
const generateId = () =>
  `id-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const notifyUpdated = () => {
  window.dispatchEvent(new CustomEvent("gouvernorats-updated"));
};

const readRaw = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

const writeRaw = (data) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // localStorage indisponible (mode privé, quota, etc.) — on ignore silencieusement
  }
  notifyUpdated();
  return data;
};

// ── API : Gouvernorats ────────────────────────────────────────

// Compare les noms sans tenir compte des accents, des majuscules ni de "Le "
const normalize = (name) =>
  name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/^(le |la )/, "")
    .trim();

const markSeeded = () => {
  try {
    localStorage.setItem(SEED_KEY, "1");
    return true;
  } catch {
    return false;
  }
};

const isSeeded = () => {
  try {
    return localStorage.getItem(SEED_KEY) === "1";
  } catch {
    return true;
  }
};

/** Charge la liste des gouvernorats (et complète une ancienne liste, une seule fois). */
export function loadGouvernorats() {
  const existing = readRaw();

  if (!existing) {
    markSeeded();
    return writeRaw(DEFAULT_DATA);
  }

  if (isSeeded() || !markSeeded()) return existing;

  const missing = DEFAULT_DATA.filter(
    (d) =>
      !existing.some(
        (g) => g.id === d.id || normalize(g.name) === normalize(d.name)
      )
  );
  return missing.length ? writeRaw([...existing, ...missing]) : existing;
}

/** Ajoute un nouveau gouvernorat. Retourne { data } ou { error }. */
export function addGouvernorat(name) {
  const trimmed = (name ?? "").trim();
  if (!trimmed) return { error: "Le nom est obligatoire." };

  const current = loadGouvernorats();
  const exists = current.some(
    (g) => g.name.toLowerCase() === trimmed.toLowerCase()
  );
  if (exists) return { error: "Ce gouvernorat existe déjà." };

  const updated = [...current, { id: generateId(), name: trimmed, points: [] }];
  return { data: writeRaw(updated) };
}

/** Renomme un gouvernorat existant. Retourne la liste mise à jour. */
export function renameGouvernorat(id, newName) {
  const trimmed = (newName ?? "").trim();
  const current = loadGouvernorats();
  if (!trimmed) return current;

  const updated = current.map((g) =>
    g.id === id ? { ...g, name: trimmed } : g
  );
  return writeRaw(updated);
}

/** Supprime un gouvernorat (et ses points de vente). Retourne la liste mise à jour. */
export function deleteGouvernorat(id) {
  const current = loadGouvernorats();
  const updated = current.filter((g) => g.id !== id);
  return writeRaw(updated);
}

// ── API : Points de vente ────────────────────────────────────

/** Ajoute un point de vente à un gouvernorat donné. Retourne la liste mise à jour. */
export function addPoint(govId, payload) {
  const current = loadGouvernorats();
  const updated = current.map((g) =>
    g.id === govId
      ? { ...g, points: [...g.points, { id: generateId(), ...payload }] }
      : g
  );
  return writeRaw(updated);
}

/** Met à jour un point de vente existant. Retourne la liste mise à jour. */
export function updatePoint(govId, pointId, payload) {
  const current = loadGouvernorats();
  const updated = current.map((g) =>
    g.id === govId
      ? {
          ...g,
          points: g.points.map((p) =>
            p.id === pointId ? { ...p, ...payload } : p
          ),
        }
      : g
  );
  return writeRaw(updated);
}

/** Supprime un point de vente. Retourne la liste mise à jour. */
export function deletePoint(govId, pointId) {
  const current = loadGouvernorats();
  const updated = current.map((g) =>
    g.id === govId
      ? { ...g, points: g.points.filter((p) => p.id !== pointId) }
      : g
  );
  return writeRaw(updated);
}