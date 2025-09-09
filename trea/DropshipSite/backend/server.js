/**
 * Serveur principal pour l'application de dropshipping
 */

require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const path = require('path');
const config = require('./config');
const logger = require('./utils/logger');
const dbConfig = require('../database/config');
const automationService = require('./services/automation.service');

// Routes API
const apiRoutes = require('./routes');

// Création de l'application Express
const app = express();
const PORT = process.env.PORT || config.server.port || 5000;

// Configuration des middlewares
app.use(helmet()); // Sécurité des en-têtes HTTP
app.use(cors()); // Gestion des requêtes cross-origin
app.use(express.json({ limit: '10mb' })); // Parsing du JSON avec limite de taille
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(compression()); // Compression des réponses

// Logging des requêtes
app.use(morgan('dev'));

// Limitation du taux de requêtes pour prévenir les attaques par force brute
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limite chaque IP à 100 requêtes par fenêtre
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 429,
    error: 'Trop de requêtes, veuillez réessayer plus tard.'
  }
});

// Appliquer la limitation de taux aux routes d'authentification
app.use('/api/auth', apiLimiter);

// Configuration des routes
app.use('/api', apiRoutes);

// Route de base
app.get('/', (req, res) => {
  res.json({ 
    message: 'API de Dropshipping avec automatisation',
    version: process.env.npm_package_version || '1.0.0',
    status: 'active'
  });
});

// Servir les fichiers statiques du frontend en production
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, '../frontend/build')));
  
  app.get('*', (req, res) => {
    res.sendFile(path.resolve(__dirname, '../frontend/build', 'index.html'));
  });
}

// Middleware de gestion globale des erreurs
app.use((err, req, res, next) => {
  logger.error(`${err.name}: ${err.message}\n${err.stack}`);
  
  const statusCode = err.statusCode || 500;
  const errorResponse = {
    success: false,
    error: {
      code: err.code || 'SERVER_ERROR',
      message: process.env.NODE_ENV === 'production' 
        ? 'Une erreur est survenue sur le serveur' 
        : err.message
    }
  };
  
  if (process.env.NODE_ENV !== 'production' && err.stack) {
    errorResponse.error.stack = err.stack;
  }
  
  res.status(statusCode).json(errorResponse);
});

// Connexion à la base de données et démarrage du serveur
async function startServer() {
  try {
    // Connexion à MongoDB
    await dbConfig.connect();
    logger.info('Connexion à la base de données établie avec succès');
    
    // Démarrage du serveur
    const server = app.listen(PORT, () => {
      logger.info(`Serveur démarré sur http://${config.server.host || 'localhost'}:${PORT}`);
      logger.info(`Environnement: ${process.env.NODE_ENV || config.server.env}`);
      
      // Démarrage des tâches d'automatisation si configuré
      if (process.env.ENABLE_AUTOMATION === 'true') {
        automationService.startAllTasks()
          .then(() => logger.info('Services d\'automatisation démarrés'))
          .catch(err => logger.error('Erreur lors du démarrage des services d\'automatisation:', err));
      }
    });
    
    // Gestion de l'arrêt propre du serveur
    process.on('SIGTERM', async () => {
      logger.info('SIGTERM reçu. Arrêt gracieux...');
      server.close(async () => {
        logger.info('Serveur HTTP fermé.');
        
        // Arrêt des tâches d'automatisation
        if (process.env.ENABLE_AUTOMATION === 'true') {
          await automationService.stopAllTasks();
          logger.info('Services d\'automatisation arrêtés');
        }
        
        // Fermeture de la connexion à la base de données
        await dbConfig.disconnect();
        logger.info('Connexion MongoDB fermée.');
        
        process.exit(0);
      });
    });
  } catch (error) {
    logger.error('Erreur lors du démarrage du serveur:', error);
    process.exit(1);
  }
}

// Gestion de l'arrêt propre du serveur avec SIGINT
process.on('SIGINT', async () => {
  logger.info('Signal d\'arrêt reçu, fermeture des connexions...');
  
  // Arrêt des tâches d'automatisation
  if (process.env.ENABLE_AUTOMATION === 'true') {
    await automationService.stopAllTasks();
    logger.info('Services d\'automatisation arrêtés');
  }
  
  // Fermeture de la connexion à la base de données
  await dbConfig.disconnect();
  logger.info('Connexion à la base de données fermée');
  
  process.exit(0);
});

// Démarrage de l'application
startServer();