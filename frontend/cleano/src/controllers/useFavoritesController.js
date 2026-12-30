// ============================================================
// src/controllers/useFavoritesController.js
// ============================================================

import { useMemo } from "react";
import useAppStore from "../store/useAppStore";

export const useFavoritesController = () => {
  const favorites      = useAppStore((s) => s.favorites);
  const favoriteItems  = useAppStore((s) => s.favoriteItems);
  const toggleFavorite = useAppStore((s) => s.toggleFavorite);
  const addToast       = useAppStore((s) => s.addToast);

  const isFavorite = (productId) =>
    (favorites || []).some((f) => String(f) === String(productId));

  // Les produits favoris viennent du store, plus d'une liste écrite en dur
  const favoriteProducts = useMemo(
    () => (favorites || []).map((id) => favoriteItems?.[id]).filter(Boolean),
    [favorites, favoriteItems]
  );

  const handleToggle = (product) => {
    const wasAdded = !isFavorite(product.id ?? product._id);
    toggleFavorite(product);
    addToast(
      wasAdded
        ? `${product.name} ajouté aux favoris ❤️`
        : `${product.name} retiré des favoris`,
      wasAdded ? "success" : "info"
    );
  };

  return { favorites, favoriteProducts, isFavorite, handleToggle };
};