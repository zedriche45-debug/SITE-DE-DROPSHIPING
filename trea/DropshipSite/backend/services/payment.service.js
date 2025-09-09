const axios = require('axios');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const paypal = require('@paypal/checkout-server-sdk');
const config = require('../config');
const logger = require('../utils/logger');
const Transaction = require('../models/transaction.model');
const emailService = require('./email.service');

// PayPal client configuration
let paypalClient;
if (process.env.NODE_ENV === 'production') {
  const environment = new paypal.core.LiveEnvironment(
    process.env.PAYPAL_CLIENT_ID,
    process.env.PAYPAL_CLIENT_SECRET
  );
  paypalClient = new paypal.core.PayPalHttpClient(environment);
} else {
  const environment = new paypal.core.SandboxEnvironment(
    process.env.PAYPAL_CLIENT_ID,
    process.env.PAYPAL_CLIENT_SECRET
  );
  paypalClient = new paypal.core.PayPalHttpClient(environment);
}

/**
 * Payment service for handling different payment methods and withdrawals
 */
const paymentService = {
  /**
   * Process a bank transfer withdrawal
   * @param {Object} withdrawal - The withdrawal transaction object
   * @returns {Promise<Object>} - Result of the bank transfer process
   */
  processBankTransfer: async (withdrawal) => {
    try {
      // In a real implementation, this would integrate with a banking API
      // For now, we'll simulate the process
      
      const { accountNumber, bankName, accountHolderName, swiftCode, iban } = withdrawal.paymentDetails;
      
      logger.info(`Processing bank transfer for withdrawal ${withdrawal._id}`, {
        amount: withdrawal.amount,
        bankName,
        accountHolderName,
        // Don't log sensitive information in production
        accountNumberPartial: accountNumber ? `xxxx${accountNumber.slice(-4)}` : 'N/A'
      });
      
      // Simulate bank transfer processing time
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // Update withdrawal status
      withdrawal.status = 'completed';
      withdrawal.withdrawalProcessedDate = new Date();
      withdrawal.description += ' - Bank transfer processed';
      await withdrawal.save();
      
      // Send email notification
      await emailService.sendWithdrawalProcessedEmail(withdrawal.user, {
        amount: withdrawal.amount,
        paymentMethod: 'Bank Transfer',
        reference: withdrawal._id.toString(),
        processedDate: withdrawal.withdrawalProcessedDate
      });
      
      return {
        success: true,
        message: 'Bank transfer processed successfully',
        transactionId: withdrawal._id
      };
    } catch (error) {
      logger.error('Error processing bank transfer:', error);
      
      // Update withdrawal status to failed
      withdrawal.status = 'failed';
      withdrawal.description += ` - Bank transfer failed: ${error.message}`;
      await withdrawal.save();
      
      throw error;
    }
  },
  
  /**
   * Process a PayPal withdrawal
   * @param {Object} withdrawal - The withdrawal transaction object
   * @returns {Promise<Object>} - Result of the PayPal payout process
   */
  processPayPalPayout: async (withdrawal) => {
    try {
      const { paypalEmail } = withdrawal.paymentDetails;
      
      if (!paypalEmail) {
        throw new Error('PayPal email is required');
      }
      
      logger.info(`Processing PayPal payout for withdrawal ${withdrawal._id}`, {
        amount: withdrawal.amount,
        paypalEmail: paypalEmail.substring(0, 3) + '***' // Mask email for logging
      });
      
      // Create a payout request
      const request = new paypal.payouts.PayoutsPostRequest();
      request.requestBody({
        sender_batch_header: {
          sender_batch_id: `PAYOUT_${Date.now()}`,
          email_subject: 'You have a payout from DropshipSite',
          email_message: `Your withdrawal of ${withdrawal.amount} ${withdrawal.currency} has been processed.`
        },
        items: [{
          recipient_type: 'EMAIL',
          amount: {
            value: withdrawal.amount.toString(),
            currency: withdrawal.currency
          },
          note: `Withdrawal from DropshipSite - Reference: ${withdrawal._id}`,
          receiver: paypalEmail,
          sender_item_id: withdrawal._id.toString()
        }]
      });
      
      // Execute the payout
      const response = await paypalClient.execute(request);
      
      // Update withdrawal with PayPal payout details
      withdrawal.status = 'completed';
      withdrawal.withdrawalProcessedDate = new Date();
      withdrawal.reference = response.result.batch_header.payout_batch_id;
      withdrawal.description += ' - PayPal payout processed';
      withdrawal.metadata = {
        paypalPayoutId: response.result.batch_header.payout_batch_id,
        paypalPayoutStatus: response.result.batch_header.batch_status
      };
      await withdrawal.save();
      
      // Send email notification
      await emailService.sendWithdrawalProcessedEmail(withdrawal.user, {
        amount: withdrawal.amount,
        paymentMethod: 'PayPal',
        reference: withdrawal.reference,
        processedDate: withdrawal.withdrawalProcessedDate
      });
      
      return {
        success: true,
        message: 'PayPal payout processed successfully',
        payoutId: response.result.batch_header.payout_batch_id,
        status: response.result.batch_header.batch_status
      };
    } catch (error) {
      logger.error('Error processing PayPal payout:', error);
      
      // Update withdrawal status to failed
      withdrawal.status = 'failed';
      withdrawal.description += ` - PayPal payout failed: ${error.message}`;
      await withdrawal.save();
      
      throw error;
    }
  },
  
  /**
   * Process a Stripe withdrawal
   * @param {Object} withdrawal - The withdrawal transaction object
   * @returns {Promise<Object>} - Result of the Stripe transfer process
   */
  processStripeTransfer: async (withdrawal) => {
    try {
      const { stripeAccountId } = withdrawal.paymentDetails;
      
      if (!stripeAccountId) {
        throw new Error('Stripe account ID is required');
      }
      
      logger.info(`Processing Stripe transfer for withdrawal ${withdrawal._id}`, {
        amount: withdrawal.amount,
        stripeAccountId: `acct_${stripeAccountId.substring(5, 9)}***` // Mask ID for logging
      });
      
      // Create a transfer to the connected account
      const transfer = await stripe.transfers.create({
        amount: Math.round(withdrawal.amount * 100), // Convert to cents
        currency: withdrawal.currency.toLowerCase(),
        destination: stripeAccountId,
        description: `Withdrawal from DropshipSite - Reference: ${withdrawal._id}`
      });
      
      // Update withdrawal with Stripe transfer details
      withdrawal.status = 'completed';
      withdrawal.withdrawalProcessedDate = new Date();
      withdrawal.reference = transfer.id;
      withdrawal.description += ' - Stripe transfer processed';
      withdrawal.metadata = {
        stripeTransferId: transfer.id,
        stripeTransferStatus: transfer.status
      };
      await withdrawal.save();
      
      // Send email notification
      await emailService.sendWithdrawalProcessedEmail(withdrawal.user, {
        amount: withdrawal.amount,
        paymentMethod: 'Stripe',
        reference: withdrawal.reference,
        processedDate: withdrawal.withdrawalProcessedDate
      });
      
      return {
        success: true,
        message: 'Stripe transfer processed successfully',
        transferId: transfer.id,
        status: transfer.status
      };
    } catch (error) {
      logger.error('Error processing Stripe transfer:', error);
      
      // Update withdrawal status to failed
      withdrawal.status = 'failed';
      withdrawal.description += ` - Stripe transfer failed: ${error.message}`;
      await withdrawal.save();
      
      throw error;
    }
  },
  
  /**
   * Process a withdrawal based on payment method
   * @param {string} withdrawalId - The ID of the withdrawal transaction
   * @returns {Promise<Object>} - Result of the withdrawal process
   */
  processWithdrawal: async (withdrawalId) => {
    try {
      // Find the withdrawal transaction
      const withdrawal = await Transaction.findOne({
        _id: withdrawalId,
        type: 'withdrawal',
        status: 'pending'
      }).populate('user');
      
      if (!withdrawal) {
        throw new Error('Withdrawal not found or already processed');
      }
      
      // Process based on payment method
      switch (withdrawal.paymentMethod) {
        case 'bank_transfer':
          return await paymentService.processBankTransfer(withdrawal);
        
        case 'paypal':
          return await paymentService.processPayPalPayout(withdrawal);
        
        case 'stripe':
          return await paymentService.processStripeTransfer(withdrawal);
        
        default:
          throw new Error(`Unsupported payment method: ${withdrawal.paymentMethod}`);
      }
    } catch (error) {
      logger.error(`Error processing withdrawal ${withdrawalId}:`, error);
      throw error;
    }
  },
  
  /**
   * Check the status of a PayPal payout
   * @param {string} payoutBatchId - The PayPal payout batch ID
   * @returns {Promise<Object>} - The payout status
   */
  checkPayPalPayoutStatus: async (payoutBatchId) => {
    try {
      const request = new paypal.payouts.PayoutsGetRequest(payoutBatchId);
      const response = await paypalClient.execute(request);
      
      return {
        success: true,
        batchStatus: response.result.batch_header.batch_status,
        batchId: response.result.batch_header.payout_batch_id,
        items: response.result.items
      };
    } catch (error) {
      logger.error('Error checking PayPal payout status:', error);
      throw error;
    }
  },
  
  /**
   * Calculate platform fee for a transaction
   * @param {number} amount - The transaction amount
   * @param {string} transactionType - The type of transaction
   * @returns {number} - The calculated fee
   */
  calculatePlatformFee: (amount, transactionType = 'sale') => {
    // Fee structure based on transaction type
    const feeRates = {
      sale: 0.05, // 5% for sales
      withdrawal: 0.01 // 1% for withdrawals (min 1 EUR, max 10 EUR)
    };
    
    const rate = feeRates[transactionType] || feeRates.sale;
    let fee = amount * rate;
    
    // Apply minimum and maximum fee for withdrawals
    if (transactionType === 'withdrawal') {
      fee = Math.max(1, fee); // Minimum 1 EUR
      fee = Math.min(10, fee); // Maximum 10 EUR
    }
    
    // Round to 2 decimal places
    return Math.round(fee * 100) / 100;
  },
  
  /**
   * Create a platform fee transaction
   * @param {string} userId - The user ID
   * @param {number} amount - The fee amount
   * @param {string} description - The fee description
   * @param {Object} relatedTransaction - The related transaction
   * @returns {Promise<Object>} - The created fee transaction
   */
  createFeeTransaction: async (userId, amount, description, relatedTransaction = null) => {
    try {
      const feeTransaction = new Transaction({
        user: userId,
        type: 'fee',
        amount,
        status: 'completed',
        description,
        reference: relatedTransaction ? relatedTransaction._id.toString() : null,
        relatedOrder: relatedTransaction && relatedTransaction.relatedOrder ? relatedTransaction.relatedOrder : null
      });
      
      await feeTransaction.save();
      
      return feeTransaction;
    } catch (error) {
      logger.error('Error creating fee transaction:', error);
      throw error;
    }
  },
  
  /**
   * Get payment methods for a user
   * @param {string} userId - The user ID
   * @returns {Promise<Array>} - The user's saved payment methods
   */
  getUserPaymentMethods: async (userId) => {
    try {
      // Find the most recent withdrawal transactions with different payment methods
      const withdrawals = await Transaction.find({
        user: userId,
        type: 'withdrawal'
      })
        .sort({ createdAt: -1 })
        .limit(10);
      
      // Extract unique payment methods
      const paymentMethods = [];
      const methodsMap = {};
      
      withdrawals.forEach(withdrawal => {
        const { paymentMethod, paymentDetails } = withdrawal;
        
        if (paymentMethod && paymentDetails && !methodsMap[paymentMethod]) {
          // Mask sensitive information
          const maskedDetails = { ...paymentDetails };
          
          if (paymentMethod === 'bank_transfer' && maskedDetails.accountNumber) {
            maskedDetails.accountNumber = `xxxx${maskedDetails.accountNumber.slice(-4)}`;
          }
          
          paymentMethods.push({
            id: `${paymentMethod}_${withdrawal._id}`,
            type: paymentMethod,
            details: maskedDetails,
            lastUsed: withdrawal.createdAt
          });
          
          methodsMap[paymentMethod] = true;
        }
      });
      
      return paymentMethods;
    } catch (error) {
      logger.error('Error getting user payment methods:', error);
      throw error;
    }
  }
};

module.exports = paymentService;