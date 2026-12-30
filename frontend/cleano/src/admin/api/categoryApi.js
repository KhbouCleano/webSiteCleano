// src/admin/api/categoryApi.js
// Tous les appels serveur sont ici : si vos routes diffèrent, modifiez seulement ce fichier.
const API = import.meta.env.VITE_API_URL ?? "http://localhost:3000/api";

async function request(path, { method = "GET", body } = {}) {
  const token = localStorage.getItem("token");
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.message ?? `Erreur ${res.status}`);
  return data;
}

// Accepte [..], { data: [..] }, { categories: [..] } ou { products: [..] }
const toList = (d, key) => (Array.isArray(d) ? d : d?.[key] ?? d?.data ?? []);

export const getCategories = async () =>
  toList(await request("/categories"), "categories").map(c => ({
    ...c,
    id: c.id ?? c._id,
    name: c.name || c.nom || c.name_fr || c.nom_fr || c.label || c.libelle || c.title || c.titre || c.slug || `Catégorie ${c.id ?? c._id}`,
    description: c.description || c.subtitle || c.sub || c.sous_titre || "",
  }));

export const getProducts = async () =>
  toList(await request("/products"), "products").map(p => ({
    ...p,
    id: p.id ?? p._id,
    categoryId: p.category_id ?? p.categoryId ?? p.category?._id ?? p.category?.id ?? p.category ?? null,
  }));

export const createCategory = body => request("/categories", { method: "POST", body });
export const updateCategory = (id, body) => request(`/categories/${id}`, { method: "PUT", body });
export const deleteCategory = id => request(`/categories/${id}`, { method: "DELETE" });
export const assignProducts = (id, productIds) =>
  request(`/categories/${id}/products`, { method: "PUT", body: { productIds } });