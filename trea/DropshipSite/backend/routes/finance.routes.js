const express = require('express');
const router = express.Router();
const financeController = require('../controllers/finance.controller');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const { validateWithdrawalRequest } = require('../validators/finance.validator');

/**
 * @route   GET /api/finance/balance
 * @desc    Get user's current balance and financial summary
 * @access  Private
 */
router.get('/balance', authenticate(), financeController.getBalance);

/**
 * @route   GET /api/finance/transactions
 * @desc    Get transaction history with pagination
 * @access  Private
 */
router.get('/transactions', authenticate(), financeController.getTransactionHistory);

/**
 * @route   GET /api/finance/analytics
 * @desc    Get financial analytics
 * @access  Private
 */
router.get('/analytics', authenticate(), financeController.getAnalytics);

/**
 * @route   POST /api/finance/withdrawals
 * @desc    Request a withdrawal
 * @access  Private
 */
router.post('/withdrawals', authenticate(), validateWithdrawalRequest, financeController.requestWithdrawal);

/**
 * @route   DELETE /api/finance/withdrawals/:withdrawalId
 * @desc    Cancel a pending withdrawal request
 * @access  Private
 */
router.delete('/withdrawals/:withdrawalId', authenticate(), financeController.cancelWithdrawal);

/**
 * @route   GET /api/finance/withdrawals
 * @desc    Get withdrawal history
 * @access  Private
 */
router.get('/withdrawals', authenticate(), financeController.getWithdrawalHistory);

/**
 * @route   GET /api/finance/sales-overview
 * @desc    Get sales overview (for dashboard)
 * @access  Private
 */
router.get('/sales-overview', authenticate(), financeController.getSalesOverview);

/**
 * @route   GET /api/finance/payment-methods
 * @desc    Get user's saved payment methods
 * @access  Private
 */
router.get('/payment-methods', authenticate(), async (req, res, next) => {
  try {
    const paymentService = require('../services/payment.service');
    const paymentMethods = await paymentService.getUserPaymentMethods(req.user.id);
    
    return res.status(200).json({
      success: true,
      data: paymentMethods
    });
  } catch (error) {
    return next(error);
  }
});

// Admin routes

/**
 * @route   GET /api/finance/admin/pending-withdrawals
 * @desc    Admin: Get all pending withdrawals
 * @access  Admin
 */
router.get(
  '/admin/pending-withdrawals',
  authenticate(),
  authorize('admin'),
  financeController.adminGetPendingWithdrawals
);

/**
 * @route   PUT /api/finance/admin/withdrawals/:withdrawalId
 * @desc    Admin: Process a withdrawal (approve or reject)
 * @access  Admin
 */
router.put(
  '/admin/withdrawals/:withdrawalId',
  authenticate(),
  authorize('admin'),
  financeController.adminProcessWithdrawal
);

/**
 * @route   GET /api/finance/admin/overview
 * @desc    Admin: Get financial overview for all users
 * @access  Admin
 */
router.get(
  '/admin/overview',
  authenticate(),
  authorize('admin'),
  financeController.adminGetFinancialOverview
);

module.exports = router;