/**
 * Modèle de données pour les produits
 */

const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const ProductSchema = new Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    required: true
  },
  sku: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  supplier: {
    type: Schema.Types.ObjectId,
    ref: 'Supplier',
    required: true
  },
  supplierProductId: {
    type: String,
    required: true
  },
  supplierSku: {
    type: String,
    required: true
  },
  categories: [{
    type: String,
    trim: true
  }],
  tags: [{
    type: String,
    trim: true
  }],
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
  compareAtPrice: {
    type: Number,
    min: 0
  },
  stock: {
    type: Number,
    default: 0,
    min: 0
  },
  images: [{
    url: {
      type: String,
      required: true
    },
    alt: String,
    position: Number
  }],
  variants: [{
    title: String,
    sku: String,
    price: Number,
    costPrice: Number,
    stock: Number,
    options: Map,
    supplierVariantId: String
  }],
  attributes: {
    type: Map,
    of: String
  },
  dimensions: {
    weight: Number,
    width: Number,
    height: Number,
    length: Number,
    unit: {
      type: String,
      enum: ['cm', 'in'],
      default: 'cm'
    }
  },
  shipping: {
    freeShipping: {
      type: Boolean,
      default: false
    },
    processingTime: {
      type: Number,
      default: 1,
      min: 0
    },
    shippingTime: {
      type: Number,
      default: 3,
      min: 0
    }
  },
  status: {
    type: String,
    enum: ['active', 'draft', 'archived'],
    default: 'draft'
  },
  published: {
    type: Boolean,
    default: false
  },
  featured: {
    type: Boolean,
    default: false
  },
  seo: {
    title: String,
    description: String,
    keywords: [String]
  },
  syncData: {
    lastSynced: Date,
    syncErrors: [{
      date: Date,
      message: String
    }],
    syncStatus: {
      type: String,
      enum: ['pending', 'synced', 'error'],
      default: 'pending'
    }
  },
  stats: {
    views: {
      type: Number,
      default: 0
    },
    sales: {
      type: Number,
      default: 0
    },
    lastSold: Date,
    conversionRate: Number
  }
}, {
  timestamps: true
});

// Index pour la recherche
ProductSchema.index({ title: 'text', description: 'text', 'categories': 'text', 'tags': 'text' });

// Méthode pour vérifier si le produit est en stock
ProductSchema.methods.isInStock = function() {
  return this.stock > 0;
};

// Méthode pour calculer la marge
ProductSchema.methods.getMargin = function() {
  return this.price - this.costPrice;
};

// Méthode pour calculer le pourcentage de marge
ProductSchema.methods.getMarginPercentage = function() {
  if (this.costPrice === 0) return 0;
  return ((this.price - this.costPrice) / this.costPrice) * 100;
};

// Méthode pour mettre à jour le stock
ProductSchema.methods.updateStock = function(quantity) {
  this.stock = Math.max(0, this.stock + quantity);
  return this.save();
};

// Méthode statique pour trouver les produits par fournisseur
ProductSchema.statics.findBySupplier = function(supplierId) {
  return this.find({ supplier: supplierId });
};

module.exports = mongoose.model('Product', ProductSchema);