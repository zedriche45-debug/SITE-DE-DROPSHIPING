/**
 * Configuration de la base de données pour le site de dropshipping
 */

const mongoose = require('mongoose');
const logger = require('../backend/utils/logger');

// Options de connexion par défaut
const defaultOptions = {
  useNewUrlParser: true,
  useUnifiedTopology: true,
  autoIndex: true,
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 45000,
  family: 4 // Utiliser IPv4, éviter les problèmes avec IPv6
};

/**
 * Initialise la connexion à la base de données MongoDB
 * @param {string} uri - URI de connexion MongoDB
 * @param {Object} options - Options de connexion supplémentaires
 * @returns {Promise} - Promesse résolue lorsque la connexion est établie
 */
async function connect(uri, options = {}) {
  try {
    // Fusionner les options par défaut avec les options fournies
    const connectionOptions = { ...defaultOptions, ...options };
    
    // Établir la connexion
    await mongoose.connect(uri, connectionOptions);
    
    logger.info('Connexion à la base de données MongoDB établie avec succès');
    
    // Écouter les événements de connexion
    mongoose.connection.on('error', (err) => {
      logger.error('Erreur de connexion MongoDB:', err);
    });
    
    mongoose.connection.on('disconnected', () => {
      logger.warn('Déconnecté de MongoDB');
    });
    
    mongoose.connection.on('reconnected', () => {
      logger.info('Reconnecté à MongoDB');
    });
    
    return mongoose.connection;
  } catch (err) {
    logger.error('Échec de connexion à la base de données MongoDB:', err);
    throw err;
  }
}

/**
 * Ferme la connexion à la base de données
 * @returns {Promise} - Promesse résolue lorsque la connexion est fermée
 */
async function disconnect() {
  try {
    await mongoose.disconnect();
    logger.info('Déconnexion de la base de données MongoDB réussie');
  } catch (err) {
    logger.error('Erreur lors de la déconnexion de MongoDB:', err);
    throw err;
  }
}

/**
 * Vérifie l'état de la connexion à la base de données
 * @returns {Object} - État de la connexion
 */
function getStatus() {
  return {
    connected: mongoose.connection.readyState === 1,
    readyState: mongoose.connection.readyState,
    host: mongoose.connection.host,
    name: mongoose.connection.name,
    models: Object.keys(mongoose.models)
  };
}

/**
 * Crée un index de recherche en texte intégral pour un modèle
 * @param {string} modelName - Nom du modèle
 * @param {Object} fields - Champs à indexer avec leurs poids
 * @returns {Promise} - Promesse résolue lorsque l'index est créé
 */
async function createTextIndex(modelName, fields) {
  try {
    if (!mongoose.models[modelName]) {
      throw new Error(`Le modèle ${modelName} n'existe pas`);
    }
    
    const index = {};
    
    // Construire l'index avec les poids
    Object.entries(fields).forEach(([field, weight]) => {
      index[field] = 'text';
    });
    
    // Créer l'index
    await mongoose.models[modelName].collection.createIndex(index, {
      weights: fields,
      name: `${modelName}_text_search`,
      default_language: 'french'
    });
    
    logger.info(`Index de recherche créé pour le modèle ${modelName}`);
  } catch (err) {
    logger.error(`Erreur lors de la création de l'index pour ${modelName}:`, err);
    throw err;
  }
}

/**
 * Effectue une sauvegarde de la base de données
 * @param {string} outputPath - Chemin de sortie pour la sauvegarde
 * @returns {Promise<string>} - Chemin du fichier de sauvegarde
 */
async function backup(outputPath) {
  // Cette fonction est un placeholder pour une implémentation réelle
  // qui utiliserait mongodump ou une autre méthode de sauvegarde
  logger.info('Fonction de sauvegarde appelée (non implémentée)');
  return Promise.resolve(outputPath);
}

/**
 * Restaure une base de données à partir d'une sauvegarde
 * @param {string} backupPath - Chemin du fichier de sauvegarde
 * @returns {Promise<boolean>} - Succès de la restauration
 */
async function restore(backupPath) {
  // Cette fonction est un placeholder pour une implémentation réelle
  // qui utiliserait mongorestore ou une autre méthode de restauration
  logger.info('Fonction de restauration appelée (non implémentée)');
  return Promise.resolve(true);
}

module.exports = {
  connect,
  disconnect,
  getStatus,
  createTextIndex,
  backup,
  restore
};