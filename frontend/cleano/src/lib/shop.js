// Évalué une seule fois, au chargement du site
export const isShop = /^\/ecommerce(\/|$)/.test(window.location.pathname);

// Frais de livraison de la boutique, en DT
export const FRAIS_LIVRAISON = 7;