/**
 * Routes pour la gestion des produits
 */

const express = require('express');
const router = express.Router();
const productController = require('../controllers/product.controller');
const { authenticate, authorize } = require('../middleware/auth.middleware');

/**
 * @route   GET /api/products
 * @desc    Récupérer tous les produits avec pagination et filtres
 * @access  Public
 */
router.get('/', productController.getAllProducts);

/**
 * @route   GET /api/products/:id
 * @desc    Récupérer un produit par son ID
 * @access  Public
 */
router.get('/:id', productController.getProductById);

/**
 * @route   GET /api/products/sku/:sku
 * @desc    Récupérer un produit par son SKU
 * @access  Public
 */
router.get('/sku/:sku', productController.getProductBySku);

/**
 * @route   GET /api/products/slug/:slug
 * @desc    Récupérer un produit par son slug
 * @access  Public
 */
router.get('/slug/:slug', productController.getProductBySlug);

/**
 * @route   POST /api/products
 * @desc    Créer un nouveau produit
 * @access  Private/Admin
 */
router.post('/', authenticate, authorize(['admin', 'manager']), productController.createProduct);

/**
 * @route   PUT /api/products/:id
 * @desc    Mettre à jour un produit
 * @access  Private/Admin
 */
router.put('/:id', authenticate, authorize(['admin', 'manager']), productController.updateProduct);

/**
 * @route   DELETE /api/products/:id
 * @desc    Supprimer un produit
 * @access  Private/Admin
 */
router.delete('/:id', authenticate, authorize(['admin']), productController.deleteProduct);

/**
 * @route   PUT /api/products/:id/stock
 * @desc    Mettre à jour le stock d'un produit
 * @access  Private/Admin
 */
router.put('/:id/stock', authenticate, authorize(['admin', 'manager']), productController.updateProductStock);

/**
 * @route   PUT /api/products/:id/status
 * @desc    Mettre à jour le statut d'un produit
 * @access  Private/Admin
 */
router.put('/:id/status', authenticate, authorize(['admin', 'manager']), productController.updateProductStatus);

/**
 * @route   POST /api/products/bulk-import
 * @desc    Importer des produits en masse
 * @access  Private/Admin
 */
router.post('/bulk-import', authenticate, authorize(['admin']), productController.bulkImportProducts);

/**
 * @route   GET /api/products/supplier/:supplierId
 * @desc    Récupérer les produits d'un fournisseur
 * @access  Private/Admin
 */
router.get('/supplier/:supplierId', authenticate, authorize(['admin', 'manager']), productController.getProductsBySupplier);

/**
 * @route   POST /api/products/supplier/:supplierId/sync
 * @desc    Synchroniser les produits d'un fournisseur
 * @access  Private/Admin
 */
router.post('/supplier/:supplierId/sync', authenticate, authorize(['admin']), productController.syncSupplierProducts);

/**
 * @route   GET /api/products/stats
 * @desc    Récupérer les statistiques des produits
 * @access  Private/Admin
 */
router.get('/stats', authenticate, authorize(['admin', 'manager']), productController.getProductStats);

module.exports = router;