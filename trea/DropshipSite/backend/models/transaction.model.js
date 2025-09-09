const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const transactionSchema = new Schema({
  user: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  type: {
    type: String,
    enum: ['sale', 'refund', 'withdrawal', 'fee', 'adjustment'],
    required: true
  },
  amount: {
    type: Number,
    required: true
  },
  currency: {
    type: String,
    default: 'EUR'
  },
  status: {
    type: String,
    enum: ['pending', 'completed', 'failed', 'cancelled'],
    default: 'pending'
  },
  description: {
    type: String
  },
  reference: {
    type: String
  },
  relatedOrder: {
    type: Schema.Types.ObjectId,
    ref: 'Order'
  },
  paymentMethod: {
    type: String,
    enum: ['bank_transfer', 'paypal', 'stripe', 'other'],
  },
  paymentDetails: {
    accountNumber: String,
    bankName: String,
    accountHolderName: String,
    swiftCode: String,
    iban: String,
    paypalEmail: String,
    stripeAccountId: String,
    other: Schema.Types.Mixed
  },
  withdrawalRequestDate: {
    type: Date
  },
  withdrawalProcessedDate: {
    type: Date
  },
  metadata: {
    type: Schema.Types.Mixed
  }
}, {
  timestamps: true
});

// Indexes for faster queries
transactionSchema.index({ user: 1, createdAt: -1 });
transactionSchema.index({ type: 1, status: 1 });
transactionSchema.index({ relatedOrder: 1 });

// Virtual for available balance calculation
transactionSchema.virtual('isRevenue').get(function() {
  return ['sale'].includes(this.type);
});

transactionSchema.virtual('isDeduction').get(function() {
  return ['refund', 'withdrawal', 'fee'].includes(this.type);
});

// Static method to calculate user balance
transactionSchema.statics.calculateUserBalance = async function(userId) {
  const result = await this.aggregate([
    { $match: { user: mongoose.Types.ObjectId(userId), status: 'completed' } },
    { $group: {
        _id: null,
        totalRevenue: {
          $sum: {
            $cond: [{ $in: ['$type', ['sale']] }, '$amount', 0]
          }
        },
        totalDeductions: {
          $sum: {
            $cond: [{ $in: ['$type', ['refund', 'withdrawal', 'fee']] }, '$amount', 0]
          }
        }
      }
    }
  ]);

  if (result.length === 0) {
    return { balance: 0, totalRevenue: 0, totalDeductions: 0 };
  }

  const { totalRevenue, totalDeductions } = result[0];
  return {
    balance: totalRevenue - totalDeductions,
    totalRevenue,
    totalDeductions
  };
};

// Static method to get pending withdrawals
transactionSchema.statics.getPendingWithdrawals = function() {
  return this.find({
    type: 'withdrawal',
    status: 'pending'
  }).populate('user', 'email name');
};

// Static method to get transaction history with pagination
transactionSchema.statics.getTransactionHistory = function(userId, page = 1, limit = 20) {
  return this.find({ user: userId })
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .populate('relatedOrder', 'orderNumber totalAmount');
};

// Static method to get financial analytics
transactionSchema.statics.getFinancialAnalytics = async function(userId, period = 'month') {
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

  const result = await this.aggregate([
    { 
      $match: { 
        user: mongoose.Types.ObjectId(userId),
        status: 'completed',
        ...dateFilter
      } 
    },
    {
      $group: {
        _id: {
          $dateToString: { format: "%Y-%m-%d", date: "$createdAt" }
        },
        revenue: {
          $sum: {
            $cond: [{ $eq: ['$type', 'sale'] }, '$amount', 0]
          }
        },
        refunds: {
          $sum: {
            $cond: [{ $eq: ['$type', 'refund'] }, '$amount', 0]
          }
        },
        withdrawals: {
          $sum: {
            $cond: [{ $eq: ['$type', 'withdrawal'] }, '$amount', 0]
          }
        },
        fees: {
          $sum: {
            $cond: [{ $eq: ['$type', 'fee'] }, '$amount', 0]
          }
        }
      }
    },
    { $sort: { _id: 1 } }
  ]);

  return result;
};

const Transaction = mongoose.model('Transaction', transactionSchema);

module.exports = Transaction;