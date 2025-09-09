/**
 * Routes pour la gestion des commandes
 */

const express = require('express');
const router = express.Router();
const orderController = require('../controllers/order.controller');
const { authenticate, authorize } = require('../middleware/auth.middleware');

/**
 * @route   GET /api/orders
 * @desc    Récupérer toutes les commandes avec pagination et filtres
 * @access  Private/Admin
 */
router.get('/', authenticate, authorize(['admin', 'manager', 'support']), orderController.getAllOrders);

/**
 * @route   GET /api/orders/:id
 * @desc    Récupérer une commande par son ID
 * @access  Private/Admin ou Owner
 */
router.get('/:id', authenticate, orderController.getOrderById);

/**
 * @route   GET /api/orders/number/:orderNumber
 * @desc    Récupérer une commande par son numéro
 * @access  Private/Admin ou Owner
 */
router.get('/number/:orderNumber', authenticate, orderController.getOrderByNumber);

/**
 * @route   POST /api/orders
 * @desc    Créer une nouvelle commande
 * @access  Private
 */
router.post('/', authenticate, orderController.createOrder);

/**
 * @route   PUT /api/orders/:id/status
 * @desc    Mettre à jour le statut d'une commande
 * @access  Private/Admin
 */
router.put('/:id/status', authenticate, authorize(['admin', 'manager', 'support']), orderController.updateOrderStatus);

/**
 * @route   POST /api/orders/:id/tracking
 * @desc    Ajouter des informations de suivi à une commande
 * @access  Private/Admin
 */
router.post('/:id/tracking', authenticate, authorize(['admin', 'manager', 'support']), orderController.addTrackingInfo);

/**
 * @route   POST /api/orders/:id/refund
 * @desc    Ajouter un remboursement à une commande
 * @access  Private/Admin
 */
router.post('/:id/refund', authenticate, authorize(['admin', 'manager']), orderController.addRefund);

/**
 * @route   GET /api/orders/customer/:customerId
 * @desc    Récupérer les commandes d'un client
 * @access  Private/Admin ou Owner
 */
router.get('/customer/:customerId', authenticate, orderController.getCustomerOrders);

/**
 * @route   GET /api/orders/stats
 * @desc    Récupérer les statistiques des commandes
 * @access  Private/Admin
 */
router.get('/stats', authenticate, authorize(['admin', 'manager']), orderController.getOrderStats);

module.exports = router;