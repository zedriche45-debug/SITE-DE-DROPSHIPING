/**
 * Modèle de données pour les commandes
 */

const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const OrderSchema = new Schema({
  orderNumber: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  customer: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  items: [{
    product: {
      type: Schema.Types.ObjectId,
      ref: 'Product',
      required: true
    },
    variant: {
      type: String,
      default: null
    },
    quantity: {
      type: Number,
      required: true,
      min: 1
    },
    price: {
      type: Number,
      required: true,
      min: 0
    },
    costPrice: {
      type: Number,
      required: true,
      min: 0
    },
    supplierProductId: {
      type: String,
      required: true
    },
    supplierSku: {
      type: String,
      required: true
    },
    title: String,
    sku: String,
    imageUrl: String
  }],
  shippingAddress: {
    firstName: {
      type: String,
      required: true
    },
    lastName: {
      type: String,
      required: true
    },
    address1: {
      type: String,
      required: true
    },
    address2: String,
    city: {
      type: String,
      required: true
    },
    state: {
      type: String,
      required: true
    },
    postalCode: {
      type: String,
      required: true
    },
    country: {
      type: String,
      required: true
    },
    phone: String,
    email: {
      type: String,
      required: true
    }
  },
  billingAddress: {
    firstName: String,
    lastName: String,
    address1: String,
    address2: String,
    city: String,
    state: String,
    postalCode: String,
    country: String,
    phone: String,
    email: String,
    sameAsShipping: {
      type: Boolean,
      default: true
    }
  },
  paymentDetails: {
    method: {
      type: String,
      enum: ['credit_card', 'paypal', 'bank_transfer', 'other'],
      required: true
    },
    transactionId: String,
    status: {
      type: String,
      enum: ['pending', 'completed', 'failed', 'refunded'],
      default: 'pending'
    },
    amount: {
      type: Number,
      required: true
    },
    currency: {
      type: String,
      default: 'EUR'
    },
    paymentDate: Date,
    cardLast4: String
  },
  totals: {
    subtotal: {
      type: Number,
      required: true
    },
    shipping: {
      type: Number,
      default: 0
    },
    tax: {
      type: Number,
      default: 0
    },
    discount: {
      type: Number,
      default: 0
    },
    total: {
      type: Number,
      required: true
    }
  },
  status: {
    type: String,
    enum: ['pending', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded', 'error'],
    default: 'pending'
  },
  supplierOrders: [{
    supplier: {
      type: Schema.Types.ObjectId,
      ref: 'Supplier',
      required: true
    },
    supplierOrderId: String,
    supplierOrderNumber: String,
    items: [{
      supplierProductId: String,
      supplierSku: String,
      quantity: Number,
      price: Number
    }],
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'error'],
      default: 'pending'
    },
    trackingNumber: String,
    trackingUrl: String,
    shippingMethod: String,
    estimatedDelivery: Date,
    notes: String,
    createdAt: {
      type: Date,
      default: Date.now
    },
    updatedAt: Date
  }],
  notes: String,
  tags: [String],
  processingHistory: [{
    status: String,
    timestamp: {
      type: Date,
      default: Date.now
    },
    note: String,
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User'
    }
  }],
  processingFailCount: {
    type: Number,
    default: 0
  },
  lastError: String,
  isAutomated: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Générer un numéro de commande unique
OrderSchema.pre('save', async function(next) {
  if (this.isNew) {
    const date = new Date();
    const year = date.getFullYear().toString().substr(-2);
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    
    // Trouver le dernier numéro de commande pour aujourd'hui
    const prefix = `ORD-${year}${month}${day}-`;
    const lastOrder = await this.constructor.findOne(
      { orderNumber: new RegExp(`^${prefix}`) },
      { orderNumber: 1 },
      { sort: { orderNumber: -1 } }
    );
    
    let sequence = 1;
    if (lastOrder) {
      const lastSequence = parseInt(lastOrder.orderNumber.split('-').pop());
      if (!isNaN(lastSequence)) {
        sequence = lastSequence + 1;
      }
    }
    
    this.orderNumber = `${prefix}${sequence.toString().padStart(4, '0')}`;
  }
  next();
});

// Méthode pour calculer le profit de la commande
OrderSchema.methods.calculateProfit = function() {
  let totalCost = 0;
  let totalRevenue = 0;
  
  this.items.forEach(item => {
    totalCost += item.costPrice * item.quantity;
    totalRevenue += item.price * item.quantity;
  });
  
  return totalRevenue - totalCost;
};

// Méthode pour ajouter une entrée à l'historique de traitement
OrderSchema.methods.addToHistory = function(status, note, userId) {
  this.processingHistory.push({
    status,
    note,
    user: userId,
    timestamp: new Date()
  });
  
  return this.save();
};

// Méthode statique pour trouver les commandes en attente
OrderSchema.statics.getPendingOrders = function() {
  return this.find({ status: 'pending' })
    .sort({ createdAt: 1 });
};

module.exports = mongoose.model('Order', OrderSchema);