const Transaction = require('../models/transaction.model');
const User = require('../models/user.model');
const Order = require('../models/order.model');
const logger = require('../utils/logger');
const { ApiError } = require('../utils/error.utils');
const mongoose = require('mongoose');

/**
 * Finance controller for handling financial transactions, analytics and withdrawals
 */
const financeController = {
  /**
   * Get user's current balance and financial summary
   */
  getBalance: async (req, res, next) => {
    try {
      const userId = req.user.id;
      
      const balanceInfo = await Transaction.calculateUserBalance(userId);
      
      // Get pending withdrawals amount
      const pendingWithdrawals = await Transaction.find({
        user: userId,
        type: 'withdrawal',
        status: 'pending'
      });
      
      const pendingWithdrawalAmount = pendingWithdrawals.reduce(
        (total, transaction) => total + transaction.amount, 0
      );
      
      // Calculate available balance (total balance minus pending withdrawals)
      const availableBalance = balanceInfo.balance - pendingWithdrawalAmount;
      
      return res.status(200).json({
        success: true,
        data: {
          ...balanceInfo,
          pendingWithdrawalAmount,
          availableBalance,
          currency: 'EUR' // Default currency
        }
      });
    } catch (error) {
      logger.error('Error getting balance:', error);
      return next(new ApiError(500, 'Failed to retrieve balance information'));
    }
  },
  
  /**
   * Get transaction history with pagination
   */
  getTransactionHistory: async (req, res, next) => {
    try {
      const userId = req.user.id;
      const { page = 1, limit = 20, type } = req.query;
      
      const query = { user: userId };
      
      // Filter by transaction type if provided
      if (type && ['sale', 'refund', 'withdrawal', 'fee', 'adjustment'].includes(type)) {
        query.type = type;
      }
      
      const options = {
        page: parseInt(page, 10),
        limit: parseInt(limit, 10),
        sort: { createdAt: -1 },
        populate: [{ path: 'relatedOrder', select: 'orderNumber totalAmount' }]
      };
      
      const transactions = await Transaction.find(query)
        .sort({ createdAt: -1 })
        .skip((options.page - 1) * options.limit)
        .limit(options.limit)
        .populate('relatedOrder', 'orderNumber totalAmount');
      
      const total = await Transaction.countDocuments(query);
      
      return res.status(200).json({
        success: true,
        data: {
          transactions,
          pagination: {
            total,
            page: options.page,
            limit: options.limit,
            pages: Math.ceil(total / options.limit)
          }
        }
      });
    } catch (error) {
      logger.error('Error getting transaction history:', error);
      return next(new ApiError(500, 'Failed to retrieve transaction history'));
    }
  },
  
  /**
   * Get financial analytics
   */
  getAnalytics: async (req, res, next) => {
    try {
      const userId = req.user.id;
      const { period = 'month', startDate, endDate } = req.query;
      
      let dateFilter = {};
      const now = new Date();
      
      // Handle custom date range
      if (startDate && endDate) {
        dateFilter = {
          createdAt: {
            $gte: new Date(startDate),
            $lte: new Date(endDate)
          }
        };
      }
      // Use predefined periods
      else if (['week', 'month', 'year'].includes(period)) {
        const analytics = await Transaction.getFinancialAnalytics(userId, period);
        
        // Calculate totals
        const totals = analytics.reduce((acc, day) => {
          acc.revenue += day.revenue || 0;
          acc.refunds += day.refunds || 0;
          acc.withdrawals += day.withdrawals || 0;
          acc.fees += day.fees || 0;
          return acc;
        }, { revenue: 0, refunds: 0, withdrawals: 0, fees: 0 });
        
        // Calculate net profit
        totals.netProfit = totals.revenue - totals.refunds - totals.fees;
        
        return res.status(200).json({
          success: true,
          data: {
            dailyData: analytics,
            totals,
            period
          }
        });
      }
      
      return res.status(400).json({
        success: false,
        error: 'Invalid period or date range'
      });
    } catch (error) {
      logger.error('Error getting financial analytics:', error);
      return next(new ApiError(500, 'Failed to retrieve financial analytics'));
    }
  },
  
  /**
   * Request a withdrawal
   */
  requestWithdrawal: async (req, res, next) => {
    const session = await mongoose.startSession();
    session.startTransaction();
    
    try {
      const userId = req.user.id;
      const { amount, paymentMethod, paymentDetails } = req.body;
      
      // Validate amount
      if (!amount || amount <= 0) {
        return next(new ApiError(400, 'Invalid withdrawal amount'));
      }
      
      // Validate payment method
      if (!paymentMethod || !['bank_transfer', 'paypal', 'stripe', 'other'].includes(paymentMethod)) {
        return next(new ApiError(400, 'Invalid payment method'));
      }
      
      // Validate payment details based on method
      if (paymentMethod === 'bank_transfer') {
        const { accountNumber, bankName, accountHolderName } = paymentDetails || {};
        if (!accountNumber || !bankName || !accountHolderName) {
          return next(new ApiError(400, 'Incomplete bank transfer details'));
        }
      } else if (paymentMethod === 'paypal' && (!paymentDetails || !paymentDetails.paypalEmail)) {
        return next(new ApiError(400, 'PayPal email is required'));
      } else if (paymentMethod === 'stripe' && (!paymentDetails || !paymentDetails.stripeAccountId)) {
        return next(new ApiError(400, 'Stripe account ID is required'));
      }
      
      // Check available balance
      const balanceInfo = await Transaction.calculateUserBalance(userId);
      
      // Get pending withdrawals amount
      const pendingWithdrawals = await Transaction.find({
        user: userId,
        type: 'withdrawal',
        status: 'pending'
      });
      
      const pendingWithdrawalAmount = pendingWithdrawals.reduce(
        (total, transaction) => total + transaction.amount, 0
      );
      
      // Calculate available balance
      const availableBalance = balanceInfo.balance - pendingWithdrawalAmount;
      
      // Check if user has enough balance
      if (amount > availableBalance) {
        return next(new ApiError(400, 'Insufficient funds for withdrawal'));
      }
      
      // Create withdrawal transaction
      const withdrawal = new Transaction({
        user: userId,
        type: 'withdrawal',
        amount,
        status: 'pending',
        description: `Withdrawal request via ${paymentMethod}`,
        paymentMethod,
        paymentDetails,
        withdrawalRequestDate: new Date()
      });
      
      await withdrawal.save({ session });
      
      // Commit transaction
      await session.commitTransaction();
      session.endSession();
      
      return res.status(201).json({
        success: true,
        message: 'Withdrawal request submitted successfully',
        data: {
          withdrawalId: withdrawal._id,
          amount,
          status: 'pending',
          requestDate: withdrawal.withdrawalRequestDate
        }
      });
    } catch (error) {
      // Abort transaction on error
      await session.abortTransaction();
      session.endSession();
      
      logger.error('Error requesting withdrawal:', error);
      return next(new ApiError(500, 'Failed to process withdrawal request'));
    }
  },
  
  /**
   * Cancel a pending withdrawal request
   */
  cancelWithdrawal: async (req, res, next) => {
    try {
      const userId = req.user.id;
      const { withdrawalId } = req.params;
      
      // Find the withdrawal transaction
      const withdrawal = await Transaction.findOne({
        _id: withdrawalId,
        user: userId,
        type: 'withdrawal',
        status: 'pending'
      });
      
      if (!withdrawal) {
        return next(new ApiError(404, 'Withdrawal request not found or already processed'));
      }
      
      // Update status to cancelled
      withdrawal.status = 'cancelled';
      withdrawal.description += ' - Cancelled by user';
      await withdrawal.save();
      
      return res.status(200).json({
        success: true,
        message: 'Withdrawal request cancelled successfully'
      });
    } catch (error) {
      logger.error('Error cancelling withdrawal:', error);
      return next(new ApiError(500, 'Failed to cancel withdrawal request'));
    }
  },
  
  /**
   * Get withdrawal history
   */
  getWithdrawalHistory: async (req, res, next) => {
    try {
      const userId = req.user.id;
      const { page = 1, limit = 20, status } = req.query;
      
      const query = { user: userId, type: 'withdrawal' };
      
      // Filter by status if provided
      if (status && ['pending', 'completed', 'failed', 'cancelled'].includes(status)) {
        query.status = status;
      }
      
      const options = {
        page: parseInt(page, 10),
        limit: parseInt(limit, 10),
        sort: { createdAt: -1 }
      };
      
      const withdrawals = await Transaction.find(query)
        .sort({ createdAt: -1 })
        .skip((options.page - 1) * options.limit)
        .limit(options.limit);
      
      const total = await Transaction.countDocuments(query);
      
      return res.status(200).json({
        success: true,
        data: {
          withdrawals,
          pagination: {
            total,
            page: options.page,
            limit: options.limit,
            pages: Math.ceil(total / options.limit)
          }
        }
      });
    } catch (error) {
      logger.error('Error getting withdrawal history:', error);
      return next(new ApiError(500, 'Failed to retrieve withdrawal history'));
    }
  },
  
  /**
   * Get sales overview (for dashboard)
   */
  getSalesOverview: async (req, res, next) => {
    try {
      const userId = req.user.id;
      const { period = 'month' } = req.query;
      
      // Get financial analytics for the period
      const analytics = await Transaction.getFinancialAnalytics(userId, period);
      
      // Get total orders count
      const totalOrders = await Order.countDocuments({ seller: userId });
      
      // Get recent orders
      const recentOrders = await Order.find({ seller: userId })
        .sort({ createdAt: -1 })
        .limit(5)
        .select('orderNumber customer totalAmount status createdAt');
      
      // Calculate totals from analytics
      const totals = analytics.reduce((acc, day) => {
        acc.revenue += day.revenue || 0;
        acc.refunds += day.refunds || 0;
        acc.fees += day.fees || 0;
        return acc;
      }, { revenue: 0, refunds: 0, fees: 0 });
      
      // Calculate net profit
      totals.netProfit = totals.revenue - totals.refunds - totals.fees;
      
      return res.status(200).json({
        success: true,
        data: {
          salesAnalytics: analytics,
          totals,
          totalOrders,
          recentOrders
        }
      });
    } catch (error) {
      logger.error('Error getting sales overview:', error);
      return next(new ApiError(500, 'Failed to retrieve sales overview'));
    }
  },
  
  // Admin controllers
  
  /**
   * Admin: Get all pending withdrawals
   */
  adminGetPendingWithdrawals: async (req, res, next) => {
    try {
      // Check if user is admin
      if (req.user.role !== 'admin') {
        return next(new ApiError(403, 'Unauthorized access'));
      }
      
      const { page = 1, limit = 20 } = req.query;
      
      const options = {
        page: parseInt(page, 10),
        limit: parseInt(limit, 10),
        sort: { createdAt: 1 } // Oldest first
      };
      
      const pendingWithdrawals = await Transaction.find({ type: 'withdrawal', status: 'pending' })
        .sort({ createdAt: 1 })
        .skip((options.page - 1) * options.limit)
        .limit(options.limit)
        .populate('user', 'email name');
      
      const total = await Transaction.countDocuments({ type: 'withdrawal', status: 'pending' });
      
      return res.status(200).json({
        success: true,
        data: {
          withdrawals: pendingWithdrawals,
          pagination: {
            total,
            page: options.page,
            limit: options.limit,
            pages: Math.ceil(total / options.limit)
          }
        }
      });
    } catch (error) {
      logger.error('Error getting pending withdrawals:', error);
      return next(new ApiError(500, 'Failed to retrieve pending withdrawals'));
    }
  },
  
  /**
   * Admin: Process a withdrawal (approve or reject)
   */
  adminProcessWithdrawal: async (req, res, next) => {
    const session = await mongoose.startSession();
    session.startTransaction();
    
    try {
      // Check if user is admin
      if (req.user.role !== 'admin') {
        return next(new ApiError(403, 'Unauthorized access'));
      }
      
      const { withdrawalId } = req.params;
      const { action, notes } = req.body;
      
      if (!action || !['approve', 'reject'].includes(action)) {
        return next(new ApiError(400, 'Invalid action. Must be either approve or reject'));
      }
      
      // Find the withdrawal transaction
      const withdrawal = await Transaction.findOne({
        _id: withdrawalId,
        type: 'withdrawal',
        status: 'pending'
      }).populate('user', 'email name');
      
      if (!withdrawal) {
        return next(new ApiError(404, 'Withdrawal request not found or already processed'));
      }
      
      // Update withdrawal status based on action
      if (action === 'approve') {
        withdrawal.status = 'completed';
        withdrawal.description += ' - Approved by admin';
        if (notes) withdrawal.description += `: ${notes}`;
        withdrawal.withdrawalProcessedDate = new Date();
      } else {
        withdrawal.status = 'failed';
        withdrawal.description += ' - Rejected by admin';
        if (notes) withdrawal.description += `: ${notes}`;
      }
      
      await withdrawal.save({ session });
      
      // Commit transaction
      await session.commitTransaction();
      session.endSession();
      
      return res.status(200).json({
        success: true,
        message: `Withdrawal ${action === 'approve' ? 'approved' : 'rejected'} successfully`,
        data: {
          withdrawal
        }
      });
    } catch (error) {
      // Abort transaction on error
      await session.abortTransaction();
      session.endSession();
      
      logger.error('Error processing withdrawal:', error);
      return next(new ApiError(500, 'Failed to process withdrawal'));
    }
  },
  
  /**
   * Admin: Get financial overview for all users
   */
  adminGetFinancialOverview: async (req, res, next) => {
    try {
      // Check if user is admin
      if (req.user.role !== 'admin') {
        return next(new ApiError(403, 'Unauthorized access'));
      }
      
      const { period = 'month' } = req.query;
      
      let dateFilter = {};
      const now = new Date();
      
      if (period === 'week') {
        const weekStart = new Date(now);
        weekStart.setDate(now.getDate() - now.getDay());
        weekStart.setHours(0, 0, 0, 0);
        dateFilter = { createdAt: { $gte: weekStart } };
      } else if (period === 'month') {
        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
        dateFilter = { createdAt: { $gte: monthStart } };
      } else if (period === 'year') {
        const yearStart = new Date(now.getFullYear(), 0, 1);
        dateFilter = { createdAt: { $gte: yearStart } };
      }
      
      // Get platform revenue (fees)
      const platformRevenue = await Transaction.aggregate([
        { 
          $match: { 
            type: 'fee',
            status: 'completed',
            ...dateFilter
          } 
        },
        {
          $group: {
            _id: null,
            total: { $sum: '$amount' }
          }
        }
      ]);
      
      // Get total sales
      const totalSales = await Transaction.aggregate([
        { 
          $match: { 
            type: 'sale',
            status: 'completed',
            ...dateFilter
          } 
        },
        {
          $group: {
            _id: null,
            total: { $sum: '$amount' }
          }
        }
      ]);
      
      // Get total withdrawals
      const totalWithdrawals = await Transaction.aggregate([
        { 
          $match: { 
            type: 'withdrawal',
            status: 'completed',
            ...dateFilter
          } 
        },
        {
          $group: {
            _id: null,
            total: { $sum: '$amount' }
          }
        }
      ]);
      
      // Get pending withdrawals
      const pendingWithdrawals = await Transaction.aggregate([
        { 
          $match: { 
            type: 'withdrawal',
            status: 'pending'
          } 
        },
        {
          $group: {
            _id: null,
            total: { $sum: '$amount' },
            count: { $sum: 1 }
          }
        }
      ]);
      
      // Get daily data for chart
      const dailyData = await Transaction.aggregate([
        { 
          $match: { 
            status: 'completed',
            ...dateFilter
          } 
        },
        {
          $group: {
            _id: {
              date: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
              type: "$type"
            },
            total: { $sum: "$amount" }
          }
        },
        { $sort: { "_id.date": 1 } }
      ]);
      
      // Format daily data for chart
      const formattedDailyData = {};
      dailyData.forEach(item => {
        const { date, type } = item._id;
        if (!formattedDailyData[date]) {
          formattedDailyData[date] = {
            date,
            sales: 0,
            fees: 0,
            withdrawals: 0,
            refunds: 0
          };
        }
        
        if (type === 'sale') formattedDailyData[date].sales = item.total;
        if (type === 'fee') formattedDailyData[date].fees = item.total;
        if (type === 'withdrawal') formattedDailyData[date].withdrawals = item.total;
        if (type === 'refund') formattedDailyData[date].refunds = item.total;
      });
      
      return res.status(200).json({
        success: true,
        data: {
          platformRevenue: platformRevenue.length ? platformRevenue[0].total : 0,
          totalSales: totalSales.length ? totalSales[0].total : 0,
          totalWithdrawals: totalWithdrawals.length ? totalWithdrawals[0].total : 0,
          pendingWithdrawals: {
            amount: pendingWithdrawals.length ? pendingWithdrawals[0].total : 0,
            count: pendingWithdrawals.length ? pendingWithdrawals[0].count : 0
          },
          dailyData: Object.values(formattedDailyData),
          period
        }
      });
    } catch (error) {
      logger.error('Error getting financial overview:', error);
      return next(new ApiError(500, 'Failed to retrieve financial overview'));
    }
  }
};

module.exports = financeController;