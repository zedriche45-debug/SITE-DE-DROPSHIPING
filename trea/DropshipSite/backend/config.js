/**
 * Configuration du backend pour le site de dropshipping
 */

module.exports = {
  // Configuration du serveur
  server: {
    port: process.env.PORT || 3000,
    host: process.env.HOST || 'localhost',
    env: process.env.NODE_ENV || 'development'
  },

  // Configuration de la base de données
  database: {
    uri: process.env.DB_URI || 'mongodb://localhost:27017/dropship',
    options: {
      useNewUrlParser: true,
      useUnifiedTopology: true
    }
  },

  // Configuration des fournisseurs
  suppliers: {
    // Exemple de configuration pour un fournisseur
    supplier1: {
      name: 'Fournisseur 1',
      apiUrl: process.env.SUPPLIER1_API_URL,
      apiKey: process.env.SUPPLIER1_API_KEY,
      webhookUrl: '/api/webhooks/supplier1',
      productCategories: ['électronique', 'informatique', 'accessoires'],
      syncInterval: 3600000, // Synchronisation toutes les heures (en ms)
      orderEndpoint: '/orders',
      productEndpoint: '/products',
      stockEndpoint: '/inventory'
    },
    supplier2: {
      name: 'Fournisseur 2',
      apiUrl: process.env.SUPPLIER2_API_URL,
      apiKey: process.env.SUPPLIER2_API_KEY,
      webhookUrl: '/api/webhooks/supplier2',
      productCategories: ['vêtements', 'chaussures', 'accessoires mode'],
      syncInterval: 7200000, // Synchronisation toutes les 2 heures (en ms)
      orderEndpoint: '/api/orders',
      productEndpoint: '/api/products',
      stockEndpoint: '/api/stock'
    }
    // Ajoutez d'autres fournisseurs selon vos besoins
  },

  // Configuration des emails
  email: {
    service: process.env.EMAIL_SERVICE || 'gmail',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS
    },
    from: process.env.EMAIL_FROM || 'noreply@dropship-site.com'
  },

  // Configuration des paiements
  payment: {
    stripe: {
      secretKey: process.env.STRIPE_SECRET_KEY,
      publicKey: process.env.STRIPE_PUBLIC_KEY,
      webhookSecret: process.env.STRIPE_WEBHOOK_SECRET
    },
    paypal: {
      clientId: process.env.PAYPAL_CLIENT_ID,
      clientSecret: process.env.PAYPAL_CLIENT_SECRET,
      environment: process.env.PAYPAL_ENVIRONMENT || 'sandbox'
    }
  },

  // Configuration de l'automatisation
  automation: {
    orderProcessingInterval: 300000, // Traitement des commandes toutes les 5 minutes
    stockSyncInterval: 3600000, // Synchronisation des stocks toute les heures
    priceUpdateInterval: 86400000, // Mise à jour des prix tous les jours
    retryAttempts: 3, // Nombre de tentatives en cas d'échec
    retryDelay: 60000 // Délai entre les tentatives (1 minute)
  },

  // Clés secrètes et tokens
  jwt: {
    secret: process.env.JWT_SECRET || 'votre-secret-jwt-ultra-securise',
    expiresIn: '7d'
  }
};