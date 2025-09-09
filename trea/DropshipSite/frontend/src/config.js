/**
 * Configuration du frontend pour le site de dropshipping
 */

// Configuration de l'environnement
const ENV = process.env.NODE_ENV || 'development';

// Configuration de base
const baseConfig = {
  // Nom de l'application
  appName: 'DropshipSite',
  
  // Version de l'application
  appVersion: '1.0.0',
  
  // Langue par défaut
  defaultLanguage: 'fr',
  
  // Thème par défaut (light/dark)
  defaultTheme: 'light',
  
  // Configuration des routes
  routes: {
    home: '/',
    products: '/products',
    product: '/product/:id',
    category: '/category/:slug',
    cart: '/cart',
    checkout: '/checkout',
    orderConfirmation: '/order/confirmation/:id',
    orderTracking: '/order/tracking/:id',
    account: '/account',
    login: '/login',
    register: '/register',
    forgotPassword: '/forgot-password',
    resetPassword: '/reset-password/:token',
    admin: {
      dashboard: '/admin',
      products: '/admin/products',
      productEdit: '/admin/product/:id',
      productCreate: '/admin/product/create',
      orders: '/admin/orders',
      orderDetail: '/admin/order/:id',
      customers: '/admin/customers',
      customerDetail: '/admin/customer/:id',
      suppliers: '/admin/suppliers',
      supplierDetail: '/admin/supplier/:id',
      supplierCreate: '/admin/supplier/create',
      settings: '/admin/settings',
      automation: '/admin/automation'
    }
  },
  
  // Configuration de pagination
  pagination: {
    defaultLimit: 20,
    limitOptions: [10, 20, 50, 100]
  },
  
  // Configuration des images
  images: {
    placeholderProduct: '/assets/images/placeholder-product.jpg',
    placeholderCategory: '/assets/images/placeholder-category.jpg',
    placeholderAvatar: '/assets/images/placeholder-avatar.jpg',
    logo: '/assets/images/logo.svg',
    favicon: '/favicon.ico'
  },
  
  // Configuration des notifications
  notifications: {
    position: 'top-right',
    autoClose: 5000,
    hideProgressBar: false,
    closeOnClick: true,
    pauseOnHover: true,
    draggable: true
  },
  
  // Configuration du panier
  cart: {
    storageKey: 'dropship_cart',
    expiryDays: 30
  },
  
  // Configuration de l'authentification
  auth: {
    tokenStorageKey: 'dropship_auth_token',
    refreshTokenStorageKey: 'dropship_refresh_token',
    userStorageKey: 'dropship_user',
    tokenExpiryDays: 7
  },
  
  // Configuration des préférences utilisateur
  userPreferences: {
    storageKey: 'dropship_preferences'
  },
  
  // Configuration des filtres de produits
  productFilters: {
    priceRange: {
      min: 0,
      max: 1000,
      step: 5
    },
    sortOptions: [
      { value: 'price_asc', label: 'Prix croissant' },
      { value: 'price_desc', label: 'Prix décroissant' },
      { value: 'newest', label: 'Plus récents' },
      { value: 'popularity', label: 'Popularité' },
      { value: 'rating', label: 'Avis clients' }
    ]
  },
  
  // Configuration des options de livraison
  shipping: {
    methods: [
      { id: 'standard', name: 'Standard', estimatedDays: '3-5', price: 5.99 },
      { id: 'express', name: 'Express', estimatedDays: '1-2', price: 12.99 },
      { id: 'free', name: 'Gratuit', estimatedDays: '5-7', price: 0, minOrderAmount: 50 }
    ]
  },
  
  // Configuration des méthodes de paiement
  payment: {
    methods: [
      { id: 'card', name: 'Carte bancaire', icon: 'credit-card' },
      { id: 'paypal', name: 'PayPal', icon: 'paypal' },
      { id: 'bank_transfer', name: 'Virement bancaire', icon: 'bank' }
    ]
  },
  
  // Configuration des statuts de commande
  orderStatuses: {
    pending: { label: 'En attente', color: 'warning', icon: 'clock' },
    processing: { label: 'En traitement', color: 'info', icon: 'cog' },
    shipped: { label: 'Expédiée', color: 'primary', icon: 'truck' },
    delivered: { label: 'Livrée', color: 'success', icon: 'check-circle' },
    cancelled: { label: 'Annulée', color: 'danger', icon: 'x-circle' },
    error: { label: 'Erreur', color: 'danger', icon: 'alert-triangle' }
  },
  
  // Configuration des statuts de produit
  productStatuses: {
    active: { label: 'Actif', color: 'success' },
    draft: { label: 'Brouillon', color: 'secondary' },
    archived: { label: 'Archivé', color: 'danger' },
    featured: { label: 'Mis en avant', color: 'primary' },
    outOfStock: { label: 'Rupture de stock', color: 'warning' }
  },
  
  // Configuration des formats
  formats: {
    date: 'DD/MM/YYYY',
    time: 'HH:mm',
    datetime: 'DD/MM/YYYY HH:mm',
    currency: {
      style: 'currency',
      currency: 'EUR',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }
  },
  
  // Configuration des validations de formulaire
  validation: {
    password: {
      minLength: 8,
      requireUppercase: true,
      requireLowercase: true,
      requireNumbers: true,
      requireSpecialChars: true
    },
    email: {
      pattern: /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/
    }
  }
};

// Configuration spécifique à l'environnement de développement
const developmentConfig = {
  apiBaseUrl: 'http://localhost:5000/api/v1',
  debug: true,
  mockApi: false,
  analytics: false
};

// Configuration spécifique à l'environnement de test
const testConfig = {
  apiBaseUrl: 'http://localhost:5001/api/v1',
  debug: true,
  mockApi: true,
  analytics: false
};

// Configuration spécifique à l'environnement de production
const productionConfig = {
  apiBaseUrl: 'https://api.votredomaine.com/v1',
  debug: false,
  mockApi: false,
  analytics: true,
  sentry: {
    dsn: 'https://examplePublicKey@o0.ingest.sentry.io/0',
    environment: 'production'
  }
};

// Sélectionner la configuration en fonction de l'environnement
let envConfig = {};
switch (ENV) {
  case 'production':
    envConfig = productionConfig;
    break;
  case 'test':
    envConfig = testConfig;
    break;
  default:
    envConfig = developmentConfig;
}

// Fusionner la configuration de base avec la configuration spécifique à l'environnement
const config = {
  ...baseConfig,
  ...envConfig,
  env: ENV
};

export default config;