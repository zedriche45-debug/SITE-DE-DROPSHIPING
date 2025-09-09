/**
 * Middleware d'authentification et d'autorisation
 */

const jwt = require('jsonwebtoken');
const User = require('../models/user.model');
const logger = require('../utils/logger');

/**
 * Middleware pour vérifier l'authentification de l'utilisateur
 */
exports.authenticate = async (req, res, next) => {
  try {
    // Vérifier si le token est présent dans les headers
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Accès non autorisé. Token manquant.'
      });
    }

    // Extraire le token
    const token = authHeader.split(' ')[1];

    // Vérifier et décoder le token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Vérifier si l'utilisateur existe toujours et n'est pas suspendu
    const user = await User.findById(decoded.id).select('-password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Utilisateur non trouvé.'
      });
    }

    if (user.status === 'suspended') {
      return res.status(403).json({
        success: false,
        message: 'Votre compte a été suspendu. Veuillez contacter le support.'
      });
    }

    if (user.status === 'inactive') {
      return res.status(403).json({
        success: false,
        message: 'Votre compte est inactif. Veuillez l\'activer.'
      });
    }

    // Vérifier si le token a été émis avant le dernier changement de mot de passe
    if (user.passwordChangedAt && decoded.iat < parseInt(user.passwordChangedAt.getTime() / 1000)) {
      return res.status(401).json({
        success: false,
        message: 'Le mot de passe a été modifié récemment. Veuillez vous reconnecter.'
      });
    }

    // Ajouter l'utilisateur à l'objet request
    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        message: 'Token invalide.'
      });
    }

    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Token expiré. Veuillez vous reconnecter.'
      });
    }

    logger.error(`Erreur d'authentification: ${error.message}`, { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors de l\'authentification',
      error: error.message
    });
  }
};

/**
 * Middleware pour vérifier les autorisations de l'utilisateur
 * @param {Array} roles - Tableau des rôles autorisés
 */
exports.authorize = (roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentification requise.'
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Vous n\'avez pas les autorisations nécessaires pour accéder à cette ressource.'
      });
    }

    next();
  };
};

/**
 * Middleware pour vérifier si l'utilisateur est le propriétaire de la ressource
 * ou a un rôle administratif
 * @param {Function} getResourceUserId - Fonction pour extraire l'ID utilisateur de la ressource
 */
exports.isOwnerOrAdmin = (getResourceUserId) => {
  return async (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: 'Authentification requise.'
        });
      }

      // Les administrateurs ont toujours accès
      if (req.user.role === 'admin') {
        return next();
      }

      // Obtenir l'ID utilisateur associé à la ressource
      const resourceUserId = await getResourceUserId(req);

      // Vérifier si l'utilisateur est le propriétaire
      if (resourceUserId && resourceUserId.toString() === req.user._id.toString()) {
        return next();
      }

      // Accès refusé
      return res.status(403).json({
        success: false,
        message: 'Vous n\'avez pas les autorisations nécessaires pour accéder à cette ressource.'
      });
    } catch (error) {
      logger.error(`Erreur de vérification de propriété: ${error.message}`, { error });
      res.status(500).json({
        success: false,
        message: 'Erreur lors de la vérification des autorisations',
        error: error.message
      });
    }
  };
};

/**
 * Middleware pour vérifier si l'utilisateur a un rôle spécifique
 * @param {String} role - Rôle requis
 */
exports.hasRole = (role) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentification requise.'
      });
    }

    if (req.user.role !== role) {
      return res.status(403).json({
        success: false,
        message: `Rôle ${role} requis.`
      });
    }

    next();
  };
};

/**
 * Middleware pour vérifier si l'utilisateur a un statut spécifique
 * @param {Array} statuses - Tableau des statuts autorisés
 */
exports.hasStatus = (statuses) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentification requise.'
      });
    }

    if (!statuses.includes(req.user.status)) {
      return res.status(403).json({
        success: false,
        message: 'Votre compte n\'a pas le statut requis pour cette action.'
      });
    }

    next();
  };
};