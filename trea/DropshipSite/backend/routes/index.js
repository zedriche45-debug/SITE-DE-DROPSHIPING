/**
 * Configuration des routes API pour le site de dropshipping
 */

const express = require('express');
const router = express.Router();

// Middlewares
const { authenticate, authorize } = require('../middlewares/auth');
const { validateRequest } = require('../middlewares/validation');

// Contrôleurs
const authController = require('../controllers/auth.controller');
const productController = require('../controllers/product.controller');
const orderController = require('../controllers/order.controller');
const supplierController = require('../controllers/supplier.controller');
const customerController = require('../controllers/customer.controller');
const dashboardController = require('../controllers/dashboard.controller');
const automationController = require('../controllers/automation.controller');

// Validateurs
const authValidator = require('../validators/auth.validator');
const productValidator = require('../validators/product.validator');
const orderValidator = require('../validators/order.validator');
const supplierValidator = require('../validators/supplier.validator');

/**
 * Routes d'authentification
 */
router.post('/auth/register', validateRequest(authValidator.register), authController.register);
router.post('/auth/login', validateRequest(authValidator.login), authController.login);
router.post('/auth/refresh', validateRequest(authValidator.refresh), authController.refreshToken);
router.post('/auth/forgot-password', validateRequest(authValidator.forgotPassword), authController.forgotPassword);
router.post('/auth/reset-password', validateRequest(authValidator.resetPassword), authController.resetPassword);
router.post('/auth/logout', authenticate, authController.logout);

/**
 * Routes de produits
 */
// Routes publiques
router.get('/products', productController.getAllProducts);
router.get('/products/:id', productController.getProductById);
router.get('/products/slug/:slug', productController.getProductBySlug);
router.get('/products/sku/:sku', productController.getProductBySku);
router.get('/categories', productController.getAllCategories);

// Routes administrateur
router.post('/products', authenticate, authorize('admin'), validateRequest(productValidator.create), productController.createProduct);
router.put('/products/:id', authenticate, authorize('admin'), validateRequest(productValidator.update), productController.updateProduct);
router.delete('/products/:id', authenticate, authorize('admin'), productController.deleteProduct);
router.patch('/products/:id/status', authenticate, authorize('admin'), validateRequest(productValidator.updateStatus), productController.updateProductStatus);
router.post('/products/import', authenticate, authorize('admin'), productController.importProducts);
router.get('/products/export', authenticate, authorize('admin'), productController.exportProducts);

/**
 * Routes de commandes
 */
// Routes client
router.post('/orders', validateRequest(orderValidator.create), orderController.createOrder);
router.get('/orders/tracking/:number', orderController.trackOrder);

// Routes authentifiées
router.get('/orders/my', authenticate, orderController.getMyOrders);
router.get('/orders/my/:id', authenticate, orderController.getMyOrderById);

// Routes administrateur
router.get('/orders', authenticate, authorize('admin'), orderController.getAllOrders);
router.get('/orders/:id', authenticate, authorize('admin'), orderController.getOrderById);
router.patch('/orders/:id/status', authenticate, authorize('admin'), validateRequest(orderValidator.updateStatus), orderController.updateOrderStatus);
router.post('/orders/:id/note', authenticate, authorize('admin'), validateRequest(orderValidator.addNote), orderController.addOrderNote);
router.get('/orders/export', authenticate, authorize('admin'), orderController.exportOrders);

/**
 * Routes de fournisseurs (admin uniquement)
 */
router.get('/suppliers', authenticate, authorize('admin'), supplierController.getAllSuppliers);
router.get('/suppliers/:id', authenticate, authorize('admin'), supplierController.getSupplierById);
router.post('/suppliers', authenticate, authorize('admin'), validateRequest(supplierValidator.create), supplierController.createSupplier);
router.put('/suppliers/:id', authenticate, authorize('admin'), validateRequest(supplierValidator.update), supplierController.updateSupplier);
router.delete('/suppliers/:id', authenticate, authorize('admin'), supplierController.deleteSupplier);
router.post('/suppliers/:id/sync', authenticate, authorize('admin'), validateRequest(supplierValidator.sync), supplierController.syncSupplier);
router.get('/suppliers/:id/products', authenticate, authorize('admin'), supplierController.getSupplierProducts);

/**
 * Routes de clients (admin uniquement)
 */
router.get('/customers', authenticate, authorize('admin'), customerController.getAllCustomers);
router.get('/customers/:id', authenticate, authorize('admin'), customerController.getCustomerById);
router.put('/customers/:id', authenticate, authorize('admin'), customerController.updateCustomer);
router.delete('/customers/:id', authenticate, authorize('admin'), customerController.deleteCustomer);
router.get('/customers/:id/orders', authenticate, authorize('admin'), customerController.getCustomerOrders);

/**
 * Routes de tableau de bord (admin uniquement)
 */
router.get('/dashboard/overview', authenticate, authorize('admin'), dashboardController.getOverview);
router.get('/dashboard/sales', authenticate, authorize('admin'), dashboardController.getSalesStats);
router.get('/dashboard/products', authenticate, authorize('admin'), dashboardController.getProductStats);
router.get('/dashboard/suppliers', authenticate, authorize('admin'), dashboardController.getSupplierStats);
router.get('/dashboard/customers', authenticate, authorize('admin'), dashboardController.getCustomerStats);

/**
 * Routes d'automatisation (admin uniquement)
 */
router.get('/automation/status', authenticate, authorize('admin'), automationController.getStatus);
router.post('/automation/start', authenticate, authorize('admin'), automationController.startAutomation);
router.post('/automation/stop', authenticate, authorize('admin'), automationController.stopAutomation);
router.get('/automation/logs', authenticate, authorize('admin'), automationController.getLogs);
router.post('/automation/tasks/:taskId/trigger', authenticate, authorize('admin'), automationController.triggerTask);

/**
 * Route de vérification de l'état de l'API
 */
router.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || '1.0.0'
  });
});

/**
 * Gestion des routes non trouvées
 */
router.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'ROUTE_NOT_FOUND',
      message: `Route non trouvée: ${req.originalUrl}`
    }
  });
});

module.exports = router;