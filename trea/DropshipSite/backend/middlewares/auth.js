/**
 * Middleware d'authentification et d'autorisation
 * Gère la vérification des JWT et les permissions utilisateur
 */

const jwt = require('jsonwebtoken');
const User = require('../models/user.model');
const logger = require('../utils/logger');

/**
 * Middleware qui vérifie si l'utilisateur est authentifié via JWT
 * @param {Object} req - Requête Express
 * @param {Object} res - Réponse Express
 * @param {Function} next - Fonction suivante dans la chaîne de middleware
 */
const authenticate = async (req, res, next) => {
  try {
    // Récupérer le token depuis l'en-tête Authorization
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentification requise'
        }
      });
    }

    const token = authHeader.split(' ')[1];
    
    // Vérifier et décoder le token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Vérifier si l'utilisateur existe toujours et n'est pas désactivé
    const user = await User.findById(decoded.id).select('-password');
    
    if (!user) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Utilisateur non trouvé ou désactivé'
        }
      });
    }

    // Vérifier si le token n'a pas été révoqué (par exemple après déconnexion)
    if (user.tokenVersion !== decoded.tokenVersion) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Session expirée, veuillez vous reconnecter'
        }
      });
    }

    // Ajouter l'utilisateur à l'objet requête pour utilisation ultérieure
    req.user = user;
    next();
  } catch (error) {
    logger.error('Erreur d\'authentification:', error);
    
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        error: {
          code: 'TOKEN_EXPIRED',
          message: 'Session expirée, veuillez vous reconnecter'
        }
      });
    }
    
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_TOKEN',
          message: 'Token invalide'
        }
      });
    }
    
    return res.status(500).json({
      success: false,
      error: {
        code: 'AUTH_ERROR',
        message: 'Erreur lors de l\'authentification'
      }
    });
  }
};

/**
 * Middleware qui vérifie si l'utilisateur a les rôles requis
 * @param {...String} roles - Les rôles autorisés
 * @returns {Function} Middleware Express
 */
const authorize = (...roles) => {
  return (req, res, next) => {
    // Vérifier si l'utilisateur est authentifié
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentification requise'
        }
      });
    }

    // Vérifier si l'utilisateur a un des rôles requis
    if (roles.length > 0 && !roles.includes(req.user.role)) {
      logger.warn(`Tentative d'accès non autorisé: ${req.user.email} (${req.user.role}) a essayé d'accéder à ${req.originalUrl}`);
      
      return res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: 'Vous n\'avez pas les permissions nécessaires pour accéder à cette ressource'
        }
      });
    }

    next();
  };
};

/**
 * Middleware qui vérifie si l'utilisateur est le propriétaire de la ressource
 * @param {Function} getResourceOwnerId - Fonction qui extrait l'ID du propriétaire de la ressource
 * @returns {Function} Middleware Express
 */
const isResourceOwner = (getResourceOwnerId) => {
  return async (req, res, next) => {
    try {
      // Vérifier si l'utilisateur est authentifié
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Authentification requise'
          }
        });
      }

      // Les administrateurs ont toujours accès
      if (req.user.role === 'admin') {
        return next();
      }

      // Obtenir l'ID du propriétaire de la ressource
      const ownerId = await getResourceOwnerId(req);
      
      // Vérifier si l'utilisateur est le propriétaire
      if (!ownerId || ownerId.toString() !== req.user._id.toString()) {
        return res.status(403).json({
          success: false,
          error: {
            code: 'FORBIDDEN',
            message: 'Vous n\'avez pas les permissions nécessaires pour accéder à cette ressource'
          }
        });
      }

      next();
    } catch (error) {
      logger.error('Erreur lors de la vérification du propriétaire de la ressource:', error);
      return res.status(500).json({
        success: false,
        error: {
          code: 'SERVER_ERROR',
          message: 'Erreur lors de la vérification des permissions'
        }
      });
    }
  };
};

module.exports = {
  authenticate,
  authorize,
  isResourceOwner
};