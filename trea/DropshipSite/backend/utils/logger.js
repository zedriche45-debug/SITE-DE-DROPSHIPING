/**
 * Module de journalisation pour l'application de dropshipping
 * Utilise Winston pour gérer les logs avec différents niveaux et formats
 */

const winston = require('winston');
const path = require('path');
const fs = require('fs');

// Création du dossier de logs s'il n'existe pas
const logDir = path.join(__dirname, '../../logs');
if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir, { recursive: true });
}

// Configuration des formats de log
const { format } = winston;
const logFormat = format.combine(
  format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  format.errors({ stack: true }),
  format.splat(),
  format.json()
);

// Format pour la console (plus lisible)
const consoleFormat = format.combine(
  format.colorize(),
  format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  format.printf(({ timestamp, level, message, ...meta }) => {
    return `${timestamp} ${level}: ${message} ${Object.keys(meta).length ? JSON.stringify(meta, null, 2) : ''}`;
  })
);

// Création du logger
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: logFormat,
  defaultMeta: { service: 'dropship-api' },
  transports: [
    // Écriture des logs d'erreur dans error.log
    new winston.transports.File({ 
      filename: path.join(logDir, 'error.log'), 
      level: 'error',
      maxsize: 5242880, // 5MB
      maxFiles: 5,
    }),
    // Écriture de tous les logs dans combined.log
    new winston.transports.File({ 
      filename: path.join(logDir, 'combined.log'),
      maxsize: 5242880, // 5MB
      maxFiles: 5,
    })
  ]
});

// Ajout de la sortie console en développement
if (process.env.NODE_ENV !== 'production') {
  logger.add(new winston.transports.Console({
    format: consoleFormat
  }));
}

// Fonction pour enregistrer les logs d'accès HTTP
logger.logAccess = (req, res, responseTime) => {
  const logData = {
    method: req.method,
    url: req.url,
    status: res.statusCode,
    responseTime: `${responseTime.toFixed(2)}ms`,
    userAgent: req.headers['user-agent'] || '-',
    ip: req.ip || req.headers['x-forwarded-for'] || '-'
  };

  // Ajouter l'ID utilisateur si disponible
  if (req.user && req.user.id) {
    logData.userId = req.user.id;
  }

  logger.info('HTTP Access', logData);
};

// Fonction pour enregistrer les logs d'activité utilisateur
logger.logUserActivity = (userId, action, details = {}) => {
  logger.info('User Activity', {
    userId,
    action,
    ...details
  });
};

// Fonction pour enregistrer les logs d'automatisation
logger.logAutomation = (taskName, status, details = {}) => {
  logger.info('Automation', {
    task: taskName,
    status,
    ...details
  });
};

// Fonction pour enregistrer les logs de fournisseur
logger.logSupplier = (supplierId, action, details = {}) => {
  logger.info('Supplier Integration', {
    supplierId,
    action,
    ...details
  });
};

module.exports = logger;