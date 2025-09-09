/**
 * Application principale Express
 */

const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const morgan = require('morgan');
const path = require('path');
const rateLimit = require('express-rate-limit');
const mongoSanitize = require('express-mongo-sanitize');
const xss = require('xss-clean');
const hpp = require('hpp');
const cookieParser = require('cookie-parser');
const logger = require('./utils/logger');

// Charger les variables d'environnement
require('dotenv').config();

// Créer l'application Express
const app = express();

// Connexion à la base de données MongoDB
mongoose.connect(process.env.MONGODB_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
  .then(() => {
    logger.info('Connexion à MongoDB établie avec succès');
  })
  .catch((err) => {
    logger.error(`Erreur de connexion à MongoDB: ${err.message}`, { error: err });
    process.exit(1);
  });

// Middleware de sécurité
app.use(helmet()); // Sécuriser les en-têtes HTTP
app.use(mongoSanitize()); // Prévenir les injections NoSQL
app.use(xss()); // Prévenir les attaques XSS

// Prévenir la pollution des paramètres HTTP
app.use(hpp({
  whitelist: [
    'price', 'rating', 'sort', 'limit', 'page', 'fields',
    'createdAt', 'updatedAt', 'status', 'category'
  ]
}));

// Limiter les requêtes pour prévenir les attaques par force brute
const limiter = rateLimit({
  max: 100, // 100 requêtes par IP
  windowMs: 60 * 60 * 1000, // par heure
  message: 'Trop de requêtes depuis cette IP, veuillez réessayer dans une heure!'
});
app.use('/api/auth', limiter); // Appliquer le limiteur aux routes d'authentification

// Middleware pour parser les requêtes
app.use(express.json({ limit: '10kb' })); // Limiter la taille des requêtes JSON
app.use(express.urlencoded({ extended: true, limit: '10kb' }));
app.use(cookieParser());

// Middleware de compression pour réduire la taille des réponses
app.use(compression());

// Middleware CORS pour permettre les requêtes cross-origin
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}));

// Middleware de logging
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev')); // Logging des requêtes HTTP en développement
}
app.use(logger.httpMiddleware); // Middleware personnalisé de logging

// Routes API
app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/users', require('./routes/user.routes'));
app.use('/api/products', require('./routes/product.routes'));
app.use('/api/orders', require('./routes/order.routes'));
app.use('/api/suppliers', require('./routes/supplier.routes'));
app.use('/api/finance', require('./routes/finance.routes'));

// Servir les fichiers statiques en production
if (process.env.NODE_ENV === 'production') {
  // Dossier pour les uploads
  app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
  
  // Servir l'application React
  app.use(express.static(path.join(__dirname, '../frontend/build')));
  
  app.get('*', (req, res) => {
    res.sendFile(path.resolve(__dirname, '../frontend/build/index.html'));
  });
} else {
  // Route de test pour l'API en développement
  app.get('/', (req, res) => {
    res.json({
      message: 'API DropshipSite',
      version: '1.0.0',
      status: 'running'
    });
  });
}

// Middleware de gestion des erreurs 404
app.use((req, res, next) => {
  res.status(404).json({
    success: false,
    message: `Route non trouvée: ${req.originalUrl}`
  });
});

// Middleware de gestion globale des erreurs
app.use((err, req, res, next) => {
  logger.error(`Erreur globale: ${err.message}`, { error: err });
  
  const statusCode = err.statusCode || 500;
  const status = err.status || 'error';
  
  res.status(statusCode).json({
    success: false,
    status,
    message: err.message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
});

// Exporter l'application
module.exports = app;