
'use strict';
// backend/routes/products.js

const express = require('express');
const router = express.Router();
const sequelize = require('../config/database');
const { QueryTypes } = require('sequelize');

// =====================================================
// HELPERS
// =====================================================

// Vérifier les doublons de noms
async function nameAlreadyExists(name, excludeId = null) {
  const replacements = { name: name.trim() };

  let query = `
    SELECT id
    FROM products
    WHERE LOWER(TRIM(name)) = LOWER(:name)
  `;

  if (excludeId !== null && excludeId !== undefined) {
    query += ` AND id != :excludeId`;
    replacements.excludeId = excludeId;
  }

  const [existing] = await sequelize.query(query, {
    replacements,
    type: QueryTypes.SELECT
  });

  return !!existing;
}

// Préparer les images
function normalizeImages(images) {
  if (Array.isArray(images)) {
    return images.filter(item => typeof item === 'string' && item.trim());
  }

  if (typeof images === 'string' && images.trim()) {
    try {
      const parsed = JSON.parse(images);
      return Array.isArray(parsed)
        ? parsed.filter(item => typeof item === 'string' && item.trim())
        : [];
    } catch {
      return [];
    }
  }

  return [];
}

// Préparer les badges
function normalizeBadges(badges) {
  if (Array.isArray(badges)) {
    return badges.filter(item => typeof item === 'string');
  }

  return [];
}

// Lire les badges PostgreSQL
function parseBadges(badges) {
  if (Array.isArray(badges)) return badges;

  if (typeof badges === 'string' && badges.startsWith('{')) {
    return badges.replace(/^\{|\}$/g, '')
      .split(',')
      .map(item => item.trim())
      .filter(Boolean);
  }

  return [];
}

// Reconnaître une erreur de doublon PostgreSQL
function isDuplicateError(error) {
  return error.original?.code === '23505' ||
    error.parent?.code === '23505' ||
    error.message?.includes('idx_products_name_unique');
}

// =====================================================
// GET /api/products
// Récupérer tous les produits et leurs catégories
// =====================================================

router.get('/', async (req, res) => {
  try {
    const products = await sequelize.query(
      `SELECT p.*, c.label AS category_name
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       ORDER BY p.created_at DESC`,
      { type: QueryTypes.SELECT }
    );

    const parsed = products.map(product => ({
      ...product,
      badges: parseBadges(product.badges),
      images: normalizeImages(product.images)
    }));

    res.json({
      products: parsed,
      total: parsed.length
    });

  } catch (err) {
    console.error('GET /api/products:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// =====================================================
// GET /api/products/:id
// Récupérer un produit
// =====================================================

router.get('/:id', async (req, res) => {
  try {
    const [product] = await sequelize.query(
      `SELECT p.*, c.label AS category_name
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE p.id = :id`,
      {
        replacements: { id: req.params.id },
        type: QueryTypes.SELECT
      }
    );

    if (!product) {
      return res.status(404).json({
        error: 'Produit non trouvé.'
      });
    }

    product.badges = parseBadges(product.badges);
    product.images = normalizeImages(product.images);

    res.json(product);

  } catch (err) {
    console.error('GET /api/products/:id:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// =====================================================
// POST /api/products
// Ajouter un produit avec plusieurs images
// + Stock initial et historique des mouvements
// =====================================================

router.post('/', async (req, res) => {
  const transaction = await sequelize.transaction();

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

    if (typeof name !== 'string' || !name.trim()) {
      await transaction.rollback();

      return res.status(400).json({
        success: false,
        message: 'Le nom du produit est obligatoire.'
      });
    }

    if (await nameAlreadyExists(name)) {
      await transaction.rollback();

      return res.status(409).json({
        success: false,
        message: `Un produit nommé "${name.trim()}" existe déjà.`
      });
    }

    const imagesArray = normalizeImages(images);
    const mainImage = imagesArray[0] || image || '';
    const badgesArray = normalizeBadges(badges);
    const stockInit = Math.max(0, parseInt(stock, 10) || 0);

    const [product] = await sequelize.query(
      `INSERT INTO products (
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
      RETURNING *`,
      {
        replacements: {
          name: name.trim(),
          description: description || '',
          price: parseFloat(price) || 0,
          category_id: category_id ? parseInt(category_id, 10) : null,
          stock: stockInit,
          image: mainImage,
          images: JSON.stringify(imagesArray),
          badges: JSON.stringify(badgesArray)
        },
        type: QueryTypes.SELECT,
        transaction
      }
    );

    // Enregistrer le stock initial
    if (stockInit > 0) {
      await sequelize.query(
        `INSERT INTO stock_movements (
          product_id,
          type,
          quantity,
          stock_before,
          stock_after,
          note,
          created_at
        )
        VALUES (
          :pid,
          'entree',
          :qty,
          0,
          :qty,
          :note,
          NOW()
        )`,
        {
          replacements: {
            pid: product.id,
            qty: stockInit,
            note: 'Stock initial (création du produit)'
          },
          type: QueryTypes.INSERT,
          transaction
        }
      );
    }

    await transaction.commit();

    return res.status(201).json({
      success: true,
      message: 'Produit ajouté avec succès.',
      product: {
        ...product,
        images: imagesArray,
        badges: badgesArray
      }
    });

  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }

    console.error('POST /api/products:', error.message);

    if (isDuplicateError(error)) {
      return res.status(409).json({
        success: false,
        error: 'Un produit avec ce nom existe déjà.'
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Erreur lors de l’ajout du produit.',
      error: error.message
    });
  }
});

// =====================================================
// PUT /api/products/:id
// Modifier un produit avec ses images
// + Synchronisation du stock et historique
// =====================================================

router.put('/:id', async (req, res) => {
  const transaction = await sequelize.transaction();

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

    if (typeof name !== 'string' || !name.trim()) {
      await transaction.rollback();

      return res.status(400).json({
        error: 'Le nom du produit est requis.'
      });
    }

    // Verrouiller le produit pendant la modification
    const [existing] = await sequelize.query(
      `SELECT * FROM products
       WHERE id = :id
       FOR UPDATE`,
      {
        replacements: { id },
        type: QueryTypes.SELECT,
        transaction
      }
    );

    if (!existing) {
      await transaction.rollback();

      return res.status(404).json({
        error: 'Produit introuvable.'
      });
    }

    if (await nameAlreadyExists(name, id)) {
      await transaction.rollback();

      return res.status(409).json({
        error: `Un produit nommé "${name.trim()}" existe déjà.`
      });
    }

    // Conserver les images existantes si le champ n'est pas envoyé
    const imagesArray = images === undefined
      ? normalizeImages(existing.images)
      : normalizeImages(images);

    const mainImage = images === undefined
      ? (image !== undefined ? image : (existing.image || ''))
      : (imagesArray[0] || image || '');

    const badgesArray = badges === undefined
      ? parseBadges(existing.badges)
      : normalizeBadges(badges);

    const oldStock = parseInt(existing.stock, 10) || 0;
    const newStock = stock === undefined
      ? oldStock
      : Math.max(0, parseInt(stock, 10) || 0);

    const [updatedProduct] = await sequelize.query(
      `UPDATE products
       SET
         name = :name,
         description = :description,
         price = :price,
         category_id = :category_id,
         stock = :stock,
         image = :image,
         images = CAST(:images AS jsonb),
         badges = ARRAY(
           SELECT jsonb_array_elements_text(CAST(:badges AS jsonb))
         )
       WHERE id = :id
       RETURNING *`,
      {
        replacements: {
          id,
          name: name.trim(),
          description: description || '',
          price: parseFloat(price) || 0,
          category_id: category_id ? parseInt(category_id, 10) : null,
          stock: newStock,
          image: mainImage,
          images: JSON.stringify(imagesArray),
          badges: JSON.stringify(badgesArray)
        },
        type: QueryTypes.SELECT,
        transaction
      }
    );

    // Enregistrer uniquement les changements de stock
    if (newStock !== oldStock) {
      const difference = Math.abs(newStock - oldStock);

      await sequelize.query(
        `INSERT INTO stock_movements (
          product_id,
          type,
          quantity,
          stock_before,
          stock_after,
          note,
          created_at
        )
        VALUES (
          :pid,
          :type,
          :quantity,
          :before,
          :after,
          :note,
          NOW()
        )`,
        {
          replacements: {
            pid: id,
            type: newStock > oldStock ? 'entree' : 'sortie',
            quantity: difference,
            before: oldStock,
            after: newStock,
            note: 'Modification du stock depuis la fiche produit'
          },
          type: QueryTypes.INSERT,
          transaction
        }
      );
    }

    await transaction.commit();

    return res.json({
      success: true,
      message: 'Produit modifié avec succès.',
      product: {
        ...updatedProduct,
        images: imagesArray,
        badges: badgesArray
      }
    });

  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }

    console.error('PUT /api/products:', error.message);

    if (isDuplicateError(error)) {
      return res.status(409).json({
        error: 'Un produit avec ce nom existe déjà.'
      });
    }

    return res.status(500).json({
      error: error.message || 'Erreur lors de la modification du produit.'
    });
  }
});

// =====================================================
// DELETE /api/products/:id
// Supprimer un produit
// =====================================================

router.delete('/:id', async (req, res) => {
  try {
    await sequelize.query(
      'DELETE FROM products WHERE id = :id',
      {
        replacements: { id: req.params.id },
        type: QueryTypes.DELETE
      }
    );

    return res.json({
      success: true,
      message: 'Produit supprimé avec succès.'
    });

  } catch (err) {
    console.error('DELETE /api/products/:id:', err.message);

    if (err.original?.code === '23503') {
      return res.status(409).json({
        error: 'Ce produit est lié à des commandes : désactivez-le au lieu de le supprimer.'
      });
    }

    return res.status(500).json({
      error: err.message
    });
  }
});

module.exports = router;
