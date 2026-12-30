// src/store/useAppStore.js
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { addToCart, removeFromCart, updateQty } from "../models/Cart";
import { isShop } from "../lib/shop";

const PAGE_URLS = {
  home:              "/",
  products:          "/products",
  detail:            "/product",
  cart:              "/cart",
  checkout:          "/checkout",
  track:             "/track",
  favorites:         "/favorites",
  about:             "/about",
  contact:           "/contact",
  map:               "/map",
  profile:           "/profile",
  // Admin
  admin:             "/admin",
  "admin-produits":  "/admin/produits",
  "admin-stock":     "/admin/stock",
  "admin-clients":   "/admin/clients",
  "admin-commandes": "/admin/commandes",
  "admin-colis":     "/admin/colis",
  "admin-historique":"/admin/historique",
  "admin-stock-historique":"/admin/stock-historique"
};

const URL_PAGES = {
  "/":                  "home",
  "/products":          "products",
  "/cart":              "cart",
  "/checkout":          "checkout",
  "/track":             "track",
  "/favorites":         "favorites",
  "/about":             "about",
  "/contact":           "contact",
  "/map":               "map",
  "/profile":           "profile",
  // Admin
  "/admin":             "admin",
  "/admin/produits":    "admin-produits",
  "/admin/stock":       "admin-stock",
  "/admin/clients":     "admin-clients",
  "/admin/commandes":   "admin-commandes",
  "/admin/colis":       "admin-colis",
  "/admin/historique":  "admin-historique",
  "/admin/stock-historique": "admin-stock-historique",
};

const useAppStore = create(
  persist(
    (set, get) => ({
      // ── Navigation ────────────────────────────────────────
      page: "home",
      selectedProductId: null,

      // ✅ "detail" ET "checkout" incluent maintenant l'ID produit dans l'URL,
      // ex: /product/12 ou /checkout/12
      navigate: (page, productId = null) => {
        set({ page, selectedProductId: productId });
        const url = PAGE_URLS[page] ?? "/";
        const needsId = (page === "detail" || page === "checkout") && productId;
        const path = needsId ? `${url}/${productId}` : url;
        // Dans la boutique, on garde le préfixe /ecommerce
        window.history.pushState({}, "", isShop ? `/ecommerce${path}` : path);
      },

      setPageFromUrl: (pathname) => {
        // Retire le préfixe /ecommerce et le "/" final
        const path =
          pathname.replace(/^\/ecommerce(?=\/|$)/, "").replace(/\/+$/, "") || "/";

        if (path.startsWith("/product/")) {
          set({ page: "detail", selectedProductId: path.split("/")[2] });
          return;
        }
        if (path.startsWith("/checkout/")) {
          set({ page: "checkout", selectedProductId: path.split("/")[2] });
          return;
        }
        set({ page: URL_PAGES[path] ?? "home" });
      },
      // ── Auth ─────────────────────────────────────────────
      user: null,
      authModal: false,
      authTab: "login",
      setUser: (user) => set({ user }),
      logout: () => set({ user: null }),
      openAuthModal: (tab = "login") => set({ authModal: true, authTab: tab }),
      closeAuthModal: () => set({ authModal: false }),

      // ── Cart ─────────────────────────────────────────────
      cartItems: [],
      cartOpen: false,
      openCart: () => set({ cartOpen: true }),
      closeCart: () => set({ cartOpen: false }),
      addToCart: (product, qty = 1) =>
        set((s) => ({
          cartItems: addToCart(s.cartItems || [], product, qty)
        })),
      removeFromCart: (productId) =>
        set((s) => ({
          cartItems: removeFromCart(s.cartItems || [], productId)
        })),
      updateQty: (productId, qty) =>
        set((s) => ({
          cartItems: updateQty(s.cartItems || [], productId, qty)
        })),
      clearCart: () => set({ cartItems: [] }),

      // ── Favorites ────────────────────────────────────────
      favorites: [],      // les id
      favoriteItems: {},  // les produits complets, rangés par id
      toggleFavorite: (product) =>
        set((s) => {
          const id = product.id ?? product._id;
          const current = s.favorites || [];
          const exists = current.some((f) => String(f) === String(id));
          const items = { ...s.favoriteItems };

          if (exists) delete items[id];
          else items[id] = { ...product, id };

          return {
            favorites: exists
              ? current.filter((f) => String(f) !== String(id))
              : [...current, id],
            favoriteItems: items,
          };
        }),

      // ── Tracking ─────────────────────────────────────────
      trackingNumber: null,
      setTrackingNumber: (num) => set({ trackingNumber: num }),

      // ── Notifications ──────────────────────────────────────
      notifications: [],
      addNotification: (notif) => {
        const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        set((s) => ({
          notifications: [
            { id, read: false, createdAt: new Date().toISOString(), ...notif },
            ...(s.notifications || []),
          ].slice(0, 50), // on garde les 50 dernières notifications
        }));
        return id;
      },
      markNotificationRead: (id) =>
        set((s) => ({
          notifications: (s.notifications || []).map((n) =>
            n.id === id ? { ...n, read: true } : n
          ),
        })),
      markAllNotificationsRead: () =>
        set((s) => ({
          notifications: (s.notifications || []).map((n) => ({ ...n, read: true })),
        })),
      removeNotification: (id) =>
        set((s) => ({
          notifications: (s.notifications || []).filter((n) => n.id !== id),
        })),
      clearNotifications: () => set({ notifications: [] }),

      // ── Toasts ───────────────────────────────────────────
      toasts: [],
      addToast: (message, type = "success") => {
        const id = Date.now();
        set((s) => ({ toasts: [...(s.toasts || []), { id, message, type }] }));
        setTimeout(() => {
          set((s) => ({ toasts: (s.toasts || []).filter((t) => t.id !== id) }));
        }, 3000);
      },
      removeToast: (id) =>
        set((s) => ({ toasts: (s.toasts || []).filter((t) => t.id !== id) })),
    }),
    {
      name: "cleano-store",
      partialize: (state) => ({
        cartItems:     state.cartItems || [],
        favorites:     state.favorites || [],
        favoriteItems: state.favoriteItems || {},
        user:          state.user || null,
        notifications: state.notifications || [],
      }),
    }
  )
);

// ✅ Add selectors to prevent unnecessary re-renders
export const useCartItems = () => useAppStore((state) => state.cartItems || []);
export const useFavorites = () => useAppStore((state) => state.favorites || []);
export const useUser = () => useAppStore((state) => state.user);
export const useNotifications = () => useAppStore((state) => state.notifications || []);
export const useUnreadNotifications = () => {
  const notifications = useAppStore((state) => state.notifications || []);
  return notifications.filter((n) => !n.read).length;
};
export const useCartTotal = () => {
  const cartItems = useAppStore((state) => state.cartItems || []);
  return cartItems.reduce((sum, item) => sum + (parseFloat(item.price) || 0) * (item.quantity || 1), 0);
};

export default useAppStore;