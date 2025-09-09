/**
 * Modèle de données pour les fournisseurs
 */

const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const SupplierSchema = new Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  code: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  description: {
    type: String,
    trim: true
  },
  apiUrl: {
    type: String,
    required: true,
    trim: true
  },
  apiKey: {
    type: String,
    required: true
  },
  apiSecret: {
    type: String,
    required: false
  },
  active: {
    type: Boolean,
    default: true
  },
  productCategories: [{
    type: String,
    trim: true
  }],
  endpoints: {
    orders: {
      type: String,
      default: '/orders'
    },
    products: {
      type: String,
      default: '/products'
    },
    stock: {
      type: String,
      default: '/inventory'
    }
  },
  syncSettings: {
    interval: {
      type: Number,
      default: 3600000 // 1 heure en millisecondes
    },
    lastSync: {
      type: Date,
      default: null
    },
    autoSync: {
      type: Boolean,
      default: true
    }
  },
  webhookUrl: {
    type: String,
    trim: true
  },
  webhookSecret: {
    type: String
  },
  credentials: {
    username: String,
    password: String,
    token: String,
    tokenExpiry: Date
  },
  settings: {
    autoCreateProducts: {
      type: Boolean,
      default: true
    },
    autoUpdatePrices: {
      type: Boolean,
      default: true
    },
    markupPercentage: {
      type: Number,
      default: 30
    },
    minimumMarkup: {
      type: Number,
      default: 5
    },
    stockThreshold: {
      type: Number,
      default: 5
    },
    orderConfirmationDelay: {
      type: Number,
      default: 0 // Délai en minutes avant de confirmer une commande
    }
  },
  contactInfo: {
    email: String,
    phone: String,
    website: String,
    contactPerson: String
  },
  stats: {
    totalOrders: {
      type: Number,
      default: 0
    },
    successfulOrders: {
      type: Number,
      default: 0
    },
    failedOrders: {
      type: Number,
      default: 0
    },
    totalProducts: {
      type: Number,
      default: 0
    },
    lastOrderDate: Date,
    averageProcessingTime: Number
  }
}, {
  timestamps: true
});

// Méthode pour vérifier si les informations d'API sont valides
SupplierSchema.methods.validateApiCredentials = async function() {
  // Cette méthode serait implémentée pour tester la connexion à l'API du fournisseur
  // Retourne true si les informations sont valides, false sinon
  return true;
};

// Méthode pour générer une URL d'API complète
SupplierSchema.methods.getFullApiUrl = function(endpoint) {
  const baseUrl = this.apiUrl.endsWith('/') ? this.apiUrl.slice(0, -1) : this.apiUrl;
  const path = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  return `${baseUrl}${path}`;
};

// Méthode pour calculer le prix de vente d'un produit
SupplierSchema.methods.calculateSellingPrice = function(supplierPrice) {
  const markup = Math.max(
    supplierPrice * (this.settings.markupPercentage / 100),
    this.settings.minimumMarkup
  );
  return supplierPrice + markup;
};

module.exports = mongoose.model('Supplier', SupplierSchema);