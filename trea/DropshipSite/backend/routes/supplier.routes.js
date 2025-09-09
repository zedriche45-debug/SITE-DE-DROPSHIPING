/**
 * Routes pour la gestion des fournisseurs
 */

const express = require('express');
const router = express.Router();
const supplierController = require('../controllers/supplier.controller');
const { authenticate, authorize } = require('../middleware/auth.middleware');

/**
 * @route   GET /api/suppliers
 * @desc    Récupérer tous les fournisseurs avec pagination et filtres
 * @access  Private/Admin
 */
router.get('/', authenticate, authorize(['admin', 'manager']), supplierController.getAllSuppliers);

/**
 * @route   GET /api/suppliers/:id
 * @desc    Récupérer un fournisseur par son ID
 * @access  Private/Admin
 */
router.get('/:id', authenticate, authorize(['admin', 'manager']), supplierController.getSupplierById);

/**
 * @route   POST /api/suppliers
 * @desc    Créer un nouveau fournisseur
 * @access  Private/Admin
 */
router.post('/', authenticate, authorize(['admin']), supplierController.createSupplier);

/**
 * @route   PUT /api/suppliers/:id
 * @desc    Mettre à jour un fournisseur
 * @access  Private/Admin
 */
router.put('/:id', authenticate, authorize(['admin']), supplierController.updateSupplier);

/**
 * @route   DELETE /api/suppliers/:id
 * @desc    Supprimer un fournisseur
 * @access  Private/Admin
 */
router.delete('/:id', authenticate, authorize(['admin']), supplierController.deleteSupplier);

/**
 * @route   POST /api/suppliers/:id/test-connection
 * @desc    Tester la connexion API avec un fournisseur
 * @access  Private/Admin
 */
router.post('/:id/test-connection', authenticate, authorize(['admin', 'manager']), supplierController.testApiConnection);

/**
 * @route   POST /api/suppliers/:id/sync
 * @desc    Synchroniser les produits avec un fournisseur
 * @access  Private/Admin
 */
router.post('/:id/sync', authenticate, authorize(['admin']), supplierController.syncProducts);

/**
 * @route   GET /api/suppliers/stats
 * @desc    Récupérer les statistiques des fournisseurs
 * @access  Private/Admin
 */
router.get('/stats', authenticate, authorize(['admin']), supplierController.getSupplierStats);

module.exports = router;