
import { useState, useEffect, useCallback } from "react";
import AdminTable from "../components/AdminTable";
import {
  AdminModal,
  FormField,
  FormInput,
  FormSelect,
  FormTextarea,
} from "../components/AdminModal";

const COLOR = "#6366F1";

const EMPTY = {
  name: "",
  description: "",
  price: "",
  category_id: "",
  stock: 0,
  image: "",
  images: [],
  badges: "",
};

const parseImages = (value, mainImage = "") => {
  let result = [];

  try {
    if (Array.isArray(value)) {
      result = value;
    } else if (typeof value === "string" && value.trim()) {
      const parsed = JSON.parse(value);
      result = Array.isArray(parsed) ? parsed : [];
    }
  } catch {
    result = [];
  }

  if (!result.length && mainImage) result = [mainImage];

  return [...new Set(result.filter(Boolean))];
};

const BADGE_STYLE = (color) => ({
  display: "inline-block",
  padding: "3px 9px",
  borderRadius: 20,
  fontSize: 10,
  fontWeight: 700,
  background: `${color}18`,
  color,
  border: `1px solid ${color}30`,
  marginRight: 4,
});

const STATUS_BADGE = (stock) => {
  if (stock <= 0) return { label: "Rupture", color: "#EF4444" };
  if (stock <= 5) return { label: "Faible", color: "#F59E0B" };
  return { label: "En stock", color: "#10B981" };
};

// ── Icônes ────────────────────────────────────────────────

const IcoBox = (c = COLOR, s = 20) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none"
    stroke={c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4z" />
    <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
    <line x1="12" y1="22" x2="12" y2="12" />
  </svg>
);

const IcoImage = (c = "#8892B0", s = 18) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none"
    stroke={c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <circle cx="8.5" cy="8.5" r="1.5" />
    <polyline points="21 15 16 10 5 21" />
  </svg>
);

const IcoUpload = (c = COLOR, s = 22) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none"
    stroke={c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="16 16 12 12 8 16" />
    <line x1="12" y1="12" x2="12" y2="21" />
    <path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3" />
  </svg>
);

// ── Champ multi-images ─────────────────────────────────────

function MultiImageField({ value = [], onChange }) {
  const [tab, setTab] = useState("upload");
  const [url, setUrl] = useState("");

  const addImages = (newImages) => {
    const validImages = newImages.filter(Boolean);
    onChange([...value, ...validImages]);
  };

  const handleFiles = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    const readers = files.map((file) => {
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(file);
      });
    });

    Promise.all(readers).then((results) => {
      addImages(results);
    });

    e.target.value = "";
  };

  const handleAddUrl = () => {
    const newUrls = url
      .split("\n")
      .map((item) => item.trim())
      .filter(Boolean);

    if (!newUrls.length) return;

    addImages(newUrls);
    setUrl("");
  };

  const removeImage = (index) => {
    onChange(value.filter((_, i) => i !== index));
  };

  return (
    <div>
      <div style={{
        display: "flex",
        gap: 8,
        marginBottom: 12,
      }}>
        {[
          ["upload", "Importer des fichiers"],
          ["url", "Ajouter des URL"],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            style={{
              padding: "8px 13px",
              borderRadius: 9,
              fontSize: 11,
              fontWeight: 700,
              border: `1.5px solid ${tab === key ? COLOR : "#E8EAF6"}`,
              background: tab === key ? `${COLOR}12` : "#fff",
              color: tab === key ? COLOR : "#8892B0",
              cursor: "pointer",
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "upload" ? (
        <label style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          padding: 22,
          border: `2px dashed ${COLOR}55`,
          borderRadius: 12,
          cursor: "pointer",
          background: `${COLOR}06`,
        }}>
          {IcoUpload()}
          <span style={{
            fontSize: 12,
            color: "#6366F1",
            fontWeight: 700,
          }}>
            Cliquer pour sélectionner plusieurs images
          </span>
          <span style={{ fontSize: 10, color: "#8892B0" }}>
            JPG, PNG, WEBP...
          </span>
          <input
            type="file"
            accept="image/*"
            multiple
            onChange={handleFiles}
            style={{ display: "none" }}
          />
        </label>
      ) : (
        <div>
          <textarea
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder={"https://exemple.com/image1.jpg\nhttps://exemple.com/image2.jpg"}
            rows={3}
            style={{
              width: "100%",
              padding: 11,
              border: "1.5px solid #E8EAF6",
              borderRadius: 10,
              fontSize: 12,
              resize: "vertical",
              boxSizing: "border-box",
              fontFamily: "inherit",
            }}
          />
          <button
            type="button"
            onClick={handleAddUrl}
            style={{
              marginTop: 8,
              padding: "8px 14px",
              background: COLOR,
              color: "#fff",
              border: "none",
              borderRadius: 8,
              cursor: "pointer",
              fontWeight: 700,
              fontSize: 11,
            }}
          >
            + Ajouter les images
          </button>
        </div>
      )}

      <div style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        marginTop: 16,
        marginBottom: 10,
      }}>
        <strong style={{ fontSize: 12, color: "#1B2559" }}>
          Images du produit ({value.length})
        </strong>
        {value.length > 0 && (
          <span style={{ fontSize: 10, color: "#10B981" }}>
            La première image est l'image principale
          </span>
        )}
      </div>

      {value.length > 0 ? (
        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(85px, 1fr))",
          gap: 10,
        }}>
          {value.map((src, index) => (
            <div key={`${index}-${src.slice(0, 30)}`} style={{
              position: "relative",
              borderRadius: 10,
              overflow: "hidden",
              border: index === 0
                ? `2px solid ${COLOR}`
                : "1px solid #E8EAF6",
              background: "#F8F9FF",
            }}>
              <img
                src={src}
                alt={`Image ${index + 1}`}
                style={{
                  width: "100%",
                  height: 85,
                  objectFit: "cover",
                  display: "block",
                }}
                onError={(e) => {
                  e.currentTarget.style.opacity = "0.25";
                }}
              />

              {index === 0 && (
                <span style={{
                  position: "absolute",
                  bottom: 0,
                  left: 0,
                  right: 0,
                  background: COLOR,
                  color: "#fff",
                  fontSize: 9,
                  textAlign: "center",
                  padding: 4,
                  fontWeight: 700,
                }}>
                  PRINCIPALE
                </span>
              )}

              <button
                type="button"
                onClick={() => removeImage(index)}
                title="Supprimer cette image"
                style={{
                  position: "absolute",
                  top: 4,
                  right: 4,
                  width: 21,
                  height: 21,
                  borderRadius: "50%",
                  background: "#EF4444",
                  color: "#fff",
                  border: "2px solid #fff",
                  cursor: "pointer",
                  fontSize: 13,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div style={{
          padding: 18,
          textAlign: "center",
          background: "#F8F9FF",
          borderRadius: 10,
          color: "#8892B0",
          fontSize: 11,
        }}>
          Aucune image ajoutée.
        </div>
      )}
    </div>
  );
}

// ── Page principale ────────────────────────────────────────

export default function ProduitsPage() {
  const [rows, setRows] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const [modalAdj, setModalAdj] = useState(false);
  const [editingAdj, setEditingAdj] = useState(null);
  const [formAdj, setFormAdj] = useState({
    adjustment: 0,
    reason: "entree",
    note: "",
  });
  const [savingAdj, setSavingAdj] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);

    try {
      const [p, c] = await Promise.all([
        fetch("/api/products").then((r) => {
          if (!r.ok) throw new Error("Erreur produits");
          return r.json();
        }),
        fetch("/api/categories").then((r) => {
          if (!r.ok) throw new Error("Erreur catégories");
          return r.json();
        }),
      ]);

      const products = p.products ?? p ?? [];

      setRows(products.map((product) => ({
        ...product,
        images: parseImages(product.images, product.image),
        badges: Array.isArray(product.badges)
          ? product.badges
          : [],
      })));

      setCategories(c.categories ?? c ?? []);
    } catch (error) {
      console.error("Erreur chargement :", error);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // ── Ouvrir les modales ────────────────────────────────

  const openAdd = () => {
    setEditing(null);
    setForm({ ...EMPTY, images: [] });
    setFormError("");
    setModal(true);
  };

  const openEdit = (row) => {
    setEditing(row);

    const images = parseImages(row.images, row.image);

    setForm({
      ...row,
      images,
      image: images[0] || row.image || "",
      badges: (row.badges ?? []).join(", "),
    });

    setFormError("");
    setModal(true);
  };

  const closeModal = () => {
    setModal(false);
    setEditing(null);
    setFormError("");
  };

  const f = (key) => (e) => {
    setForm((prev) => ({
      ...prev,
      [key]: e.target.value,
    }));
  };

  // ── Enregistrer le produit ────────────────────────────

  const handleSubmit = async () => {
    if (!form.name.trim()) {
      setFormError("Le nom du produit est requis.");
      return;
    }

    const images = form.images || [];

    const payload = {
      ...form,
      image: images[0] || "",
      images: JSON.stringify(images),
      price: parseFloat(form.price) || 0,
      stock: parseInt(form.stock) || 0,
      category_id: form.category_id
        ? parseInt(form.category_id)
        : null,
      badges: form.badges
        ? form.badges.split(",").map((b) => b.trim()).filter(Boolean)
        : [],
    };

    setSaving(true);
    setFormError("");

    try {
      const res = await fetch(
        editing
          ? `/api/products/${editing.id}`
          : "/api/products",
        {
          method: editing ? "PUT" : "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        }
      );

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setFormError(
          data.error || "Impossible d'enregistrer le produit."
        );
        setSaving(false);
        return;
      }

      await load();
      closeModal();
    } catch (error) {
      console.error("Erreur sauvegarde :", error);
      setFormError(
        "Erreur de connexion au serveur. Vérifiez votre API."
      );
    }

    setSaving(false);
  };

  // ── Supprimer un produit ──────────────────────────────

  const handleDelete = async (row) => {
    try {
      const res = await fetch(`/api/products/${row.id}`, {
        method: "DELETE",
      });

      if (!res.ok) throw new Error("Suppression impossible");

      await load();
    } catch (error) {
      console.error(error);
    }
  };

  // ── Gestion du stock ──────────────────────────────────

  const openAdj = (row) => {
    setEditingAdj(row);
    setFormAdj({
      adjustment: 0,
      reason: "entree",
      note: "",
    });
    setModalAdj(true);
  };

  const closeAdj = () => {
    setModalAdj(false);
    setEditingAdj(null);
  };

  const fa = (key) => (e) => {
    setFormAdj((prev) => ({
      ...prev,
      [key]: e.target.value,
    }));
  };

  const handleAdjust = async () => {
    if (!editingAdj) return;

    setSavingAdj(true);

    try {
      const res = await fetch("/api/stock/movement", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          productId: editingAdj.id,
          type: formAdj.reason,
          quantity: parseInt(formAdj.adjustment) || 0,
          note: formAdj.note.trim() || undefined,
        }),
      });

      if (!res.ok) throw new Error("Erreur stock");

      const { stock } = await res.json();

      setRows((prev) =>
        prev.map((r) =>
          r.id === editingAdj.id ? { ...r, stock } : r
        )
      );
    } catch (error) {
      console.error("Erreur ajustement :", error);
      setSavingAdj(false);
      return;
    }

    setSavingAdj(false);
    closeAdj();
  };

  const newStockPreview = editingAdj
    ? formAdj.reason === "correction"
      ? parseInt(formAdj.adjustment) || 0
      : editingAdj.stock +
        (formAdj.reason === "sortie" ? -1 : 1) *
          (parseInt(formAdj.adjustment) || 0)
    : 0;

  // ── Colonnes du tableau ───────────────────────────────

  const COLUMNS = [
    {
      key: "image",
      label: "Images",
      render: (v, row) => {
        const images = parseImages(row.images, v);
        const mainImage = images[0];

        return mainImage ? (
          <div style={{ position: "relative", width: 48 }}>
            <img
              src={mainImage}
              alt={row.name}
              style={{
                width: 44,
                height: 44,
                objectFit: "cover",
                borderRadius: 9,
                border: "1.5px solid #E8EAF6",
              }}
            />
            {images.length > 1 && (
              <span style={{
                position: "absolute",
                bottom: -5,
                right: -5,
                background: COLOR,
                color: "#fff",
                borderRadius: 20,
                padding: "2px 5px",
                fontSize: 9,
                fontWeight: 700,
              }}>
                +{images.length - 1}
              </span>
            )}
          </div>
        ) : (
          <div style={{
            width: 44,
            height: 44,
            borderRadius: 9,
            background: "#F8F9FF",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}>
            {IcoImage()}
          </div>
        );
      },
    },
    {
      key: "name",
      label: "Produit",
      render: (v, row) => (
        <div>
          <div style={{ fontWeight: 700, color: "#1B2559" }}>
            {v}
          </div>
          <div style={{
            fontSize: 11,
            color: "#8892B0",
            marginTop: 2,
          }}>
            {row.description?.slice(0, 50)}
          </div>
        </div>
      ),
    },
    {
      key: "category_id",
      label: "Catégorie",
      render: (v) => {
        const cat = categories.find(
          (c) => String(c.id) === String(v)
        );

        return (
          <span style={BADGE_STYLE(COLOR)}>
            {cat?.label ?? "—"}
          </span>
        );
      },
    },
    {
      key: "price",
      label: "Prix",
      render: (v) => (
        <strong style={{ color: "#E7398B" }}>
          {Number(v).toFixed(2)} TND
        </strong>
      ),
    },
    {
      key: "stock",
      label: "Stock",
      render: (v, row) => {
        const { label, color } = STATUS_BADGE(v);

        return (
          <div style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            flexWrap: "wrap",
          }}>
            <strong>{v}</strong>
            <span style={BADGE_STYLE(color)}>{label}</span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                openAdj(row);
              }}
              style={{
                padding: "4px 8px",
                background: "#F0FDF4",
                color: "#10B981",
                border: "1px solid #86EFAC",
                borderRadius: 8,
                cursor: "pointer",
                fontSize: 10,
                fontWeight: 700,
              }}
            >
              Ajuster
            </button>
          </div>
        );
      },
    },
    {
      key: "badges",
      label: "Badges",
      render: (v) =>
        (v ?? []).map((b) => (
          <span key={b} style={BADGE_STYLE("#E7398B")}>
            {b}
          </span>
        )),
    },
  ];

  return (
    <>
      <AdminTable
        title="Gestion des Produits"
        icon={IcoBox(COLOR, 22)}
        color={COLOR}
        columns={COLUMNS}
        rows={rows}
        loading={loading}
        onAdd={openAdd}
        onEdit={openEdit}
        onDelete={handleDelete}
        searchKeys={["name", "description"]}
        addLabel="Nouveau produit"
      />

      {/* ── Modal produit ─────────────────────────────── */}

      <AdminModal
        open={modal}
        onClose={closeModal}
        title={editing ? "Modifier le produit" : "Nouveau produit"}
        color={COLOR}
        onSubmit={handleSubmit}
        submitLabel={
          saving
            ? "Enregistrement…"
            : editing
              ? "Mettre à jour"
              : "Créer le produit"
        }
      >
        {formError && (
          <div style={{
            background: "#FEF2F2",
            border: "1px solid #FCA5A5",
            borderRadius: 10,
            padding: "10px 14px",
            marginBottom: 14,
            fontSize: 12,
            color: "#EF4444",
          }}>
            {formError}
          </div>
        )}


        <FormField label="Nom du produit" required>
          <FormInput
            value={form.name}
            onChange={f("name")}
            placeholder="Ex: Nettoyant Multi-surfaces"
          />
        </FormField>

        <FormField label="Description">
          <FormTextarea
            value={form.description || ""}
            onChange={f("description")}
            rows={3}
            placeholder="Description du produit…"
          />
        </FormField>

        <div style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 12,
        }}>
          <FormField label="Prix (TND)" required>
            <FormInput
              type="number"
              step="0.01"
              value={form.price}
              onChange={f("price")}
              placeholder="0.00"
            />
          </FormField>

          <FormField label="Stock">
            <FormInput
              type="number"
              value={form.stock}
              onChange={f("stock")}
              placeholder="0"
              disabled={!!editing}
            />
          </FormField>
        </div>

        {editing && (
          <p style={{
            fontSize: 11,
            color: "#8892B0",
            marginTop: -8,
            marginBottom: 12,
          }}>
            Le stock se modifie avec le bouton « Ajuster ».
          </p>
        )}

        <FormField label="Catégorie">
          <FormSelect
            value={form.category_id || ""}
            onChange={f("category_id")}
          >
            <option value="">Choisir une catégorie</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label || c.name}
              </option>
            ))}
          </FormSelect>
        </FormField>

        <FormField label="Images du produit">
          <MultiImageField
            value={form.images || []}
            onChange={(images) =>
              setForm((prev) => ({
                ...prev,
                images,
                image: images[0] || "",
              }))
            }
          />
        </FormField>


        <FormField label="Description">
          <FormTextarea
            value={form.description || ""}
            onChange={f("description")}
            rows={3}
            placeholder="Description du produit…"
          />
        </FormField>

        <div style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 12,
        }}>
          <FormField label="Prix (TND)" required>
            <FormInput
              type="number"
              step="0.01"
              value={form.price}
              onChange={f("price")}
              placeholder="0.00"
            />
          </FormField>

          <FormField label="Stock">
            <FormInput
              type="number"
              value={form.stock}
              onChange={f("stock")}
              placeholder="0"
              disabled={!!editing}
            />
          </FormField>
        </div>

        {editing && (
          <p style={{
            fontSize: 11,
            color: "#8892B0",
            marginTop: -8,
            marginBottom: 12,
          }}>
            Le stock se modifie avec le bouton « Ajuster ».
          </p>
        )}

        <FormField label="Catégorie">
          <FormSelect
            value={form.category_id || ""}
            onChange={f("category_id")}
          >
            <option value="">Choisir une catégorie</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </FormSelect>
        </FormField>

        <FormField label="Images du produit">
          <MultiImageField
            value={form.images || []}
            onChange={(images) =>
              setForm((prev) => ({
                ...prev,
                images,
                image: images[0] || "",
              }))
            }
          />
        </FormField>

        <FormField label="Badges (séparés par virgule)">
          <FormInput
            value={form.badges}
            onChange={f("badges")}
            placeholder="Nouveau, Promo, Bio"
          />
        </FormField>
      </AdminModal>

      {/* ── Modal ajustement stock ─────────────────────── */}

      <AdminModal
        open={modalAdj}
        onClose={closeAdj}
        title={`Ajuster le stock — ${editingAdj?.name ?? ""}`}
        color="#10B981"
        onSubmit={handleAdjust}
        submitLabel={
          savingAdj ? "Enregistrement…" : "Valider l'ajustement"
        }
      >
        <div style={{
          background: "#F8F9FF",
          borderRadius: 12,
          padding: "14px 18px",
          marginBottom: 16,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          border: "1px solid #E8EAF6",
        }}>
          <div>
            <strong style={{ fontSize: 13, color: "#1B2559" }}>
              {editingAdj?.name}
            </strong>
            <div style={{ fontSize: 11, color: "#8892B0" }}>
              Stock actuel
            </div>
          </div>
          <strong style={{ fontSize: 26, color: "#1B2559" }}>
            {editingAdj?.stock}
          </strong>
        </div>

        <FormField label="Type de mouvement">
          <div style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr 1fr",
            gap: 8,
          }}>
            {[
              ["entree", "Entrée", "#10B981"],
              ["sortie", "Sortie", "#EF4444"],
              ["correction", "Correction", "#F59E0B"],
            ].map(([value, label, color]) => (
              <button
                key={value}
                type="button"
                onClick={() =>
                  setFormAdj((prev) => ({ ...prev, reason: value }))
                }
                style={{
                  padding: 12,
                  borderRadius: 10,
                  cursor: "pointer",
                  border: `2px solid ${
                    formAdj.reason === value ? color : "#E8EAF6"
                  }`,
                  background:
                    formAdj.reason === value ? `${color}10` : "#F8F9FF",
                  color,
                  fontWeight: 700,
                  fontSize: 11,
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </FormField>

        <FormField
          label={
            formAdj.reason === "correction"
              ? "Nouveau stock total"
              : "Quantité"
          }
          required
        >
          <FormInput
            type="number"
            value={formAdj.adjustment}
            onChange={fa("adjustment")}
            placeholder="Ex: 10"
          />
        </FormField>

        <FormField label="Note (optionnel)">
          <FormInput
            value={formAdj.note}
            onChange={fa("note")}
            placeholder="Réception fournisseur, casse, inventaire…"
          />
        </FormField>

        <div style={{
          background: "#10B98110",
          border: "1.5px solid #10B98130",
          borderRadius: 12,
          padding: "14px 18px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}>
          <span style={{ fontSize: 12, color: "#8892B0" }}>
            Nouveau stock
          </span>
          <strong style={{ fontSize: 24, color: "#10B981" }}>
            {Math.max(0, newStockPreview)}
          </strong>
        </div>
      </AdminModal>
    </>
  );
}
