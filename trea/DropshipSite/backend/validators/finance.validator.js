const { body, param, query, validationResult } = require('express-validator');
const { ApiError } = require('../utils/error.utils');

/**
 * Middleware to validate withdrawal request
 */
const validateWithdrawalRequest = [
  // Validate amount
  body('amount')
    .notEmpty().withMessage('Amount is required')
    .isNumeric().withMessage('Amount must be a number')
    .custom(value => value > 0).withMessage('Amount must be greater than 0'),
  
  // Validate payment method
  body('paymentMethod')
    .notEmpty().withMessage('Payment method is required')
    .isIn(['bank_transfer', 'paypal', 'stripe', 'other']).withMessage('Invalid payment method'),
  
  // Validate payment details based on payment method
  body('paymentDetails').custom((value, { req }) => {
    // Check if payment details are provided
    if (!value) {
      throw new Error('Payment details are required');
    }
    
    // Validate bank transfer details
    if (req.body.paymentMethod === 'bank_transfer') {
      if (!value.accountNumber) {
        throw new Error('Account number is required for bank transfer');
      }
      if (!value.bankName) {
        throw new Error('Bank name is required for bank transfer');
      }
      if (!value.accountHolderName) {
        throw new Error('Account holder name is required for bank transfer');
      }
    }
    
    // Validate PayPal details
    else if (req.body.paymentMethod === 'paypal') {
      if (!value.paypalEmail) {
        throw new Error('PayPal email is required');
      }
      
      // Validate email format
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(value.paypalEmail)) {
        throw new Error('Invalid PayPal email format');
      }
    }
    
    // Validate Stripe details
    else if (req.body.paymentMethod === 'stripe') {
      if (!value.stripeAccountId) {
        throw new Error('Stripe account ID is required');
      }
    }
    
    return true;
  }),
  
  // Handle validation errors
  (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return next(new ApiError(400, errors.array()[0].msg));
    }
    next();
  }
];

/**
 * Middleware to validate analytics request
 */
const validateAnalyticsRequest = [
  // Validate period
  query('period')
    .optional()
    .isIn(['week', 'month', 'year']).withMessage('Invalid period. Must be week, month, or year'),
  
  // Validate date range if provided
  query('startDate')
    .optional()
    .isISO8601().withMessage('Start date must be a valid date'),
  
  query('endDate')
    .optional()
    .isISO8601().withMessage('End date must be a valid date')
    .custom((value, { req }) => {
      if (req.query.startDate && new Date(value) <= new Date(req.query.startDate)) {
        throw new Error('End date must be after start date');
      }
      return true;
    }),
  
  // Handle validation errors
  (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return next(new ApiError(400, errors.array()[0].msg));
    }
    next();
  }
];

/**
 * Middleware to validate withdrawal ID
 */
const validateWithdrawalId = [
  // Validate withdrawal ID
  param('withdrawalId')
    .notEmpty().withMessage('Withdrawal ID is required')
    .isMongoId().withMessage('Invalid withdrawal ID format'),
  
  // Handle validation errors
  (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return next(new ApiError(400, errors.array()[0].msg));
    }
    next();
  }
];

/**
 * Middleware to validate admin withdrawal processing
 */
const validateAdminWithdrawalProcess = [
  // Validate withdrawal ID
  param('withdrawalId')
    .notEmpty().withMessage('Withdrawal ID is required')
    .isMongoId().withMessage('Invalid withdrawal ID format'),
  
  // Validate action
  body('action')
    .notEmpty().withMessage('Action is required')
    .isIn(['approve', 'reject']).withMessage('Invalid action. Must be approve or reject'),
  
  // Notes are optional
  body('notes')
    .optional()
    .isString().withMessage('Notes must be a string')
    .isLength({ max: 500 }).withMessage('Notes cannot exceed 500 characters'),
  
  // Handle validation errors
  (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return next(new ApiError(400, errors.array()[0].msg));
    }
    next();
  }
];

module.exports = {
  validateWithdrawalRequest,
  validateAnalyticsRequest,
  validateWithdrawalId,
  validateAdminWithdrawalProcess
};