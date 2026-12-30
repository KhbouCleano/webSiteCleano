'use strict';
// backend/routes/products.js

const express   = require('express');
const router    = express.Router();
const sequelize = require('../config/database');
const { QueryTypes } = require('sequelize');

// ── Helper : vérifie si un nom de produit existe déjà ──────────
// Comparaison insensible à la casse et aux espaces superflus,
// pour éviter "Anti-Calcaire" / "anti-calcaire " / "ANTI-CALCAIRE" en double.
async function nameAlreadyExists(name, excludeId = null) {
  const replacements = { name: name.trim() };
  let query = `SELECT id FROM products WHERE LOWER(TRIM(name)) = LOWER(:name)`;
  if (excludeId) {
    query += ` AND id != :excludeId`;
    replacements.excludeId = excludeId;
  }
  const [existing] = await sequelize.query(query, { replacements, type: QueryTypes.SELECT });
  return !!existing;
}

// ── GET /api/products ─────────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    const products = await sequelize.query(
      `SELECT p.*, c.label AS category_name
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       ORDER BY p.created_at DESC`,
      { type: QueryTypes.SELECT }
    );
    // badges est un tableau PostgreSQL — parser si string
    const parsed = products.map(p => ({
      ...p,
      badges: Array.isArray(p.badges) ? p.badges :
              (typeof p.badges === 'string' && p.badges.startsWith('{'))
                ? p.badges.replace(/[{}]/g, '').split(',').map(b => b.trim()).filter(Boolean)
                : [],
    }));
    res.json({ products: parsed, total: parsed.length });
  } catch (err) {
    console.error('GET /api/products:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/products/:id ─────────────────────────────────────
router.get('/:id', async (req, res) => {
  try {
    const [product] = await sequelize.query(
      `SELECT p.*, c.label AS category_name
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE p.id = :id`,
      { replacements: { id: req.params.id }, type: QueryTypes.SELECT }
    );
    if (!product) return res.status(404).json({ error: 'Produit non trouvé' });
    product.badges = Array.isArray(product.badges) ? product.badges :
                     (typeof product.badges === 'string' && product.badges.startsWith('{'))
                       ? product.badges.replace(/[{}]/g, '').split(',').map(b => b.trim()).filter(Boolean)
                       : [];
    res.json(product);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
// ===============================
// AJOUTER UN PRODUIT AVEC PLUSIEURS IMAGES
// ===============================
router.post('/', async (req, res) => {
  try {
    const {
      name,
      description,
      price,
      category_id,
      stock,
      image,
      images,
      badges
    } = req.body;

    // Vérifier le nom du produit
    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Le nom du produit est obligatoire.'
      });
    }

    // Vérifier si le produit existe déjà
    const exists = await nameAlreadyExists(name.trim());

    if (exists) {
      return res.status(409).json({
        success: false,
        message: 'Ce produit existe déjà.'
      });
    }

    // Préparer les images
    let imagesArray = [];

    if (Array.isArray(images)) {
      imagesArray = images;
    } else if (typeof images === 'string' && images.trim()) {
      try {
        const parsed = JSON.parse(images);
        imagesArray = Array.isArray(parsed) ? parsed : [];
      } catch (error) {
        imagesArray = [];
      }
    }

    // Définir la première image comme image principale
    const mainImage = imagesArray[0] || image || '';

    // Préparer les badges
    const badgesArray = Array.isArray(badges) ? badges : [];

    // Insérer le produit dans PostgreSQL
    const [product] = await sequelize.query(
      `
      INSERT INTO products (
        name,
        description,
        price,
        category_id,
        stock,
        image,
        images,
        badges,
        created_at
      )
      VALUES (
        :name,
        :description,
        :price,
        :category_id,
        :stock,
        :image,
        CAST(:images AS jsonb),
        ARRAY(
          SELECT jsonb_array_elements_text(CAST(:badges AS jsonb))
        ),
        NOW()
      )
      RETURNING *
      `,
      {
        replacements: {
          name: name.trim(),
          description: description || '',
          price: parseFloat(price) || 0,
          category_id: category_id ? parseInt(category_id, 10) : null,
          stock: parseInt(stock, 10) || 0,
          image: mainImage,
          images: JSON.stringify(imagesArray),
          badges: JSON.stringify(badgesArray)
        },
        type: QueryTypes.SELECT
      }
    );

    // Retourner le produit ajouté
    return res.status(201).json({
      success: true,
      message: 'Produit ajouté avec succès.',
      product
    });

  } catch (error) {
    console.error('Erreur lors de l’ajout du produit :', error);

    return res.status(500).json({
      success: false,
      message: 'Erreur lors de l’ajout du produit.',
      error: error.message
    });
  }
});

// ── PUT /api/products/:id ────────────────────────────────────
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const {
      name,
      description,
      price,
      category_id,
      stock,
      image,
      images,
      badges
    } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        error: 'Le nom du produit est requis.'
      });
    }

    // Vérifier les doublons sans prendre en compte le produit actuel
    if (await nameAlreadyExists(name, id)) {
      return res.status(409).json({
        error: `Un produit nommé "${name.trim()}" existe déjà.`
      });
    }

    // Préparer les images
    let imagesArray = [];

    if (Array.isArray(images)) {
      imagesArray = images;
    } else if (typeof images === 'string' && images.trim()) {
      try {
        const parsed = JSON.parse(images);
        imagesArray = Array.isArray(parsed) ? parsed : [];
      } catch {
        imagesArray = [];
      }
    }

    // L'image principale correspond à la première image
    const mainImage = imagesArray[0] || image || '';

    // Préparer les badges
    const badgesArray = Array.isArray(badges) ? badges : [];

    const [updatedProduct] = await sequelize.query(
      `
      UPDATE products
      SET
        name = :name,
        description = :description,
        price = :price,
        category_id = :category_id,
        image = :image,
        images = CAST(:images AS jsonb),
        badges = ARRAY(
          SELECT jsonb_array_elements_text(CAST(:badges AS jsonb))
        )
      WHERE id = :id
      RETURNING *
      `,
      {
        replacements: {
          id,
          name: name.trim(),
          description: description || '',
          price: parseFloat(price) || 0,
          category_id: category_id ? parseInt(category_id) : null,
          image: mainImage,
          images: JSON.stringify(imagesArray),
          badges: JSON.stringify(badgesArray)
        },
        type: QueryTypes.SELECT
      }
    );

    if (!updatedProduct) {
      return res.status(404).json({
        error: 'Produit introuvable.'
      });
    }

    res.json({
      message: 'Produit modifié avec succès.',
      product: updatedProduct
    });

  } catch (error) {
    console.error('Erreur UPDATE produit:', error);

    res.status(500).json({
      error: error.message || 'Erreur lors de la modification du produit.'
    });
  }
});


// ── DELETE /api/products/:id ──────────────────────────────────
router.delete('/:id', async (req, res) => {
  try {
    await sequelize.query(
      'DELETE FROM products WHERE id = :id',
      { replacements: { id: req.params.id }, type: QueryTypes.DELETE }
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;