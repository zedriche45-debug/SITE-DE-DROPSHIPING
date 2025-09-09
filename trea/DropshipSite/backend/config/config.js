/**
 * Configuration de l'application
 */

const path = require('path');

// Charger les variables d'environnement
require('dotenv').config({
  path: path.join(__dirname, '../.env')
});

module.exports = {
  // Configuration de l'application
  app: {
    name: process.env.APP_NAME || 'DropshipSite',
    env: process.env.NODE_ENV || 'development',
    port: process.env.PORT || 5000,
    frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000',
    apiUrl: process.env.API_URL || 'http://localhost:5000/api',
    domain: process.env.DOMAIN || 'dropshipsite.com'
  },
  
  // Configuration de la base de données
  db: {
    uri: process.env.MONGODB_URI || 'mongodb://localhost:27017/dropshipsite',
    options: {
      useNewUrlParser: true,
      useUnifiedTopology: true
    }
  },
  
  // Configuration JWT
  jwt: {
    secret: process.env.JWT_SECRET || 'dropshipsite-secret-key',
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '1h',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d'
  },
  
  // Configuration des emails
  email: {
    from: process.env.EMAIL_FROM || 'noreply@dropshipsite.com',
    fromName: process.env.EMAIL_FROM_NAME || 'DropshipSite',
    host: process.env.EMAIL_HOST || 'smtp.mailtrap.io',
    port: process.env.EMAIL_PORT || 2525,
    secure: process.env.EMAIL_SECURE === 'true',
    auth: {
      user: process.env.EMAIL_USER || '',
      pass: process.env.EMAIL_PASSWORD || ''
    },
    supportEmail: process.env.SUPPORT_EMAIL || 'support@dropshipsite.com'
  },
  
  // Configuration du stockage des fichiers
  storage: {
    provider: process.env.STORAGE_PROVIDER || 'local', // 'local', 's3', etc.
    local: {
      uploadsDir: path.join(__dirname, '../uploads')
    },
    s3: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      region: process.env.AWS_REGION || 'us-east-1',
      bucket: process.env.AWS_S3_BUCKET
    }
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
      mode: process.env.PAYPAL_MODE || 'sandbox' // 'sandbox' ou 'live'
    }
  },
  
  // Configuration de la sécurité
  security: {
    bcryptSaltRounds: 10,
    rateLimiting: {
      windowMs: 60 * 60 * 1000, // 1 heure
      max: 100 // 100 requêtes par IP
    },
    cors: {
      origin: process.env.FRONTEND_URL || 'http://localhost:3000',
      credentials: true
    }
  },
  
  // Configuration des logs
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    dir: path.join(__dirname, '../logs')
  }
};