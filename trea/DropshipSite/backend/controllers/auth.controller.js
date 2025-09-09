/**
 * Contrôleur d'authentification
 * Gère l'inscription, la connexion, la déconnexion et la gestion des tokens
 */

const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const User = require('../models/user.model');
const Token = require('../models/token.model');
const logger = require('../utils/logger');
const emailService = require('../services/email.service');

/**
 * Génère un token JWT
 * @param {Object} user - Utilisateur pour lequel générer le token
 * @returns {String} Token JWT
 */
const generateToken = (user) => {
  return jwt.sign(
    { 
      id: user._id,
      email: user.email,
      role: user.role,
      tokenVersion: user.tokenVersion || 0
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '1h' }
  );
};

/**
 * Génère un token de rafraîchissement
 * @param {Object} user - Utilisateur pour lequel générer le token
 * @returns {String} Token de rafraîchissement
 */
const generateRefreshToken = (user) => {
  return jwt.sign(
    { 
      id: user._id,
      tokenVersion: user.tokenVersion || 0
    },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d' }
  );
};

/**
 * Inscription d'un nouvel utilisateur
 * @param {Object} req - Requête Express
 * @param {Object} res - Réponse Express
 */
const register = async (req, res) => {
  try {
    const { firstName, lastName, email, password, phone, companyName } = req.body;

    // Vérifier si l'email existe déjà
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'EMAIL_EXISTS',
          message: 'Cette adresse email est déjà utilisée'
        }
      });
    }

    // Créer un nouvel utilisateur
    const user = new User({
      firstName,
      lastName,
      email,
      password, // Le mot de passe sera hashé dans le middleware pre-save du modèle
      phone,
      companyName,
      role: 'user' // Par défaut, tous les nouveaux utilisateurs ont le rôle 'user'
    });

    await user.save();

    // Générer les tokens
    const token = generateToken(user);
    const refreshToken = generateRefreshToken(user);

    // Sauvegarder le refresh token dans la base de données
    const tokenDoc = new Token({
      user: user._id,
      token: refreshToken,
      type: 'refresh',
      expiresAt: new Date(Date.now() + (7 * 24 * 60 * 60 * 1000)) // 7 jours
    });

    await tokenDoc.save();

    // Envoyer un email de bienvenue
    await emailService.sendWelcomeEmail(user);

    // Logger l'activité
    logger.logUserActivity(user._id, 'REGISTER', { email: user.email });

    // Retourner les informations de l'utilisateur et les tokens
    res.status(201).json({
      success: true,
      data: {
        user: {
          id: user._id,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          role: user.role
        },
        tokens: {
          accessToken: token,
          refreshToken,
          expiresIn: parseInt(process.env.JWT_EXPIRES_IN) || 3600
        }
      }
    });
  } catch (error) {
    logger.error('Erreur lors de l\'inscription:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'REGISTRATION_FAILED',
        message: 'Erreur lors de l\'inscription'
      }
    });
  }
};

/**
 * Connexion d'un utilisateur
 * @param {Object} req - Requête Express
 * @param {Object} res - Réponse Express
 */
const login = async (req, res) => {
  try {
    const { email, password, rememberMe } = req.body;

    // Vérifier si l'utilisateur existe
    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Email ou mot de passe incorrect'
        }
      });
    }

    // Vérifier si le compte est actif
    if (!user.isActive) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'ACCOUNT_DISABLED',
          message: 'Votre compte a été désactivé. Veuillez contacter le support.'
        }
      });
    }

    // Vérifier le mot de passe
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      // Incrémenter le compteur de tentatives échouées
      user.failedLoginAttempts += 1;
      
      // Verrouiller le compte après 5 tentatives échouées
      if (user.failedLoginAttempts >= 5) {
        user.isLocked = true;
        user.lockUntil = new Date(Date.now() + (30 * 60 * 1000)); // Verrouillé pour 30 minutes
        
        await user.save();
        
        logger.warn(`Compte verrouillé après 5 tentatives échouées: ${email}`);
        
        return res.status(401).json({
          success: false,
          error: {
            code: 'ACCOUNT_LOCKED',
            message: 'Votre compte a été temporairement verrouillé suite à plusieurs tentatives de connexion échouées. Veuillez réessayer dans 30 minutes ou réinitialiser votre mot de passe.'
          }
        });
      }
      
      await user.save();
      
      return res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Email ou mot de passe incorrect'
        }
      });
    }

    // Réinitialiser le compteur de tentatives échouées et le verrouillage
    user.failedLoginAttempts = 0;
    user.isLocked = false;
    user.lockUntil = null;
    
    // Mettre à jour la dernière connexion
    user.lastLogin = new Date();
    await user.save();

    // Générer les tokens
    const token = generateToken(user);
    const refreshToken = generateRefreshToken(user);

    // Sauvegarder le refresh token dans la base de données
    const tokenDoc = new Token({
      user: user._id,
      token: refreshToken,
      type: 'refresh',
      expiresAt: new Date(Date.now() + (rememberMe ? 30 : 7) * 24 * 60 * 60 * 1000) // 7 ou 30 jours selon rememberMe
    });

    await tokenDoc.save();

    // Logger l'activité
    logger.logUserActivity(user._id, 'LOGIN', { 
      email: user.email,
      ip: req.ip || req.headers['x-forwarded-for'] || '-'
    });

    // Retourner les informations de l'utilisateur et les tokens
    res.status(200).json({
      success: true,
      data: {
        user: {
          id: user._id,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          role: user.role
        },
        tokens: {
          accessToken: token,
          refreshToken,
          expiresIn: parseInt(process.env.JWT_EXPIRES_IN) || 3600
        }
      }
    });
  } catch (error) {
    logger.error('Erreur lors de la connexion:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'LOGIN_FAILED',
        message: 'Erreur lors de la connexion'
      }
    });
  }
};

/**
 * Rafraîchissement du token d'accès
 * @param {Object} req - Requête Express
 * @param {Object} res - Réponse Express
 */
const refreshToken = async (req, res) => {
  try {
    const { refreshToken: requestToken } = req.body;

    // Vérifier si le token est fourni
    if (!requestToken) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'TOKEN_REQUIRED',
          message: 'Le token de rafraîchissement est requis'
        }
      });
    }

    // Vérifier si le token existe dans la base de données
    const tokenDoc = await Token.findOne({
      token: requestToken,
      type: 'refresh',
      expiresAt: { $gt: new Date() }
    });

    if (!tokenDoc) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_REFRESH_TOKEN',
          message: 'Token de rafraîchissement invalide ou expiré'
        }
      });
    }

    // Vérifier et décoder le token
    const decoded = jwt.verify(requestToken, process.env.JWT_REFRESH_SECRET);

    // Vérifier si l'utilisateur existe
    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'USER_NOT_FOUND',
          message: 'Utilisateur non trouvé'
        }
      });
    }

    // Vérifier si le token n'a pas été révoqué
    if (user.tokenVersion !== decoded.tokenVersion) {
      // Supprimer le token de la base de données
      await Token.deleteOne({ _id: tokenDoc._id });
      
      return res.status(401).json({
        success: false,
        error: {
          code: 'TOKEN_REVOKED',
          message: 'Token révoqué, veuillez vous reconnecter'
        }
      });
    }

    // Générer un nouveau token d'accès
    const newAccessToken = generateToken(user);

    // Logger l'activité
    logger.logUserActivity(user._id, 'TOKEN_REFRESH', { 
      email: user.email,
      ip: req.ip || req.headers['x-forwarded-for'] || '-'
    });

    // Retourner le nouveau token
    res.status(200).json({
      success: true,
      data: {
        accessToken: newAccessToken,
        expiresIn: parseInt(process.env.JWT_EXPIRES_IN) || 3600
      }
    });
  } catch (error) {
    logger.error('Erreur lors du rafraîchissement du token:', error);
    
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_TOKEN',
          message: 'Token invalide'
        }
      });
    }
    
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        error: {
          code: 'TOKEN_EXPIRED',
          message: 'Token expiré'
        }
      });
    }
    
    res.status(500).json({
      success: false,
      error: {
        code: 'TOKEN_REFRESH_FAILED',
        message: 'Erreur lors du rafraîchissement du token'
      }
    });
  }
};

/**
 * Déconnexion d'un utilisateur
 * @param {Object} req - Requête Express
 * @param {Object} res - Réponse Express
 */
const logout = async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'TOKEN_REQUIRED',
          message: 'Token d\'accès requis'
        }
      });
    }

    // Récupérer le refresh token depuis le corps de la requête
    const { refreshToken } = req.body;

    if (refreshToken) {
      // Supprimer le refresh token de la base de données
      await Token.deleteOne({ token: refreshToken, user: req.user._id });
    }

    // Incrémenter la version du token pour invalider tous les tokens existants
    await User.findByIdAndUpdate(req.user._id, {
      $inc: { tokenVersion: 1 }
    });

    // Logger l'activité
    logger.logUserActivity(req.user._id, 'LOGOUT', { 
      email: req.user.email,
      ip: req.ip || req.headers['x-forwarded-for'] || '-'
    });

    res.status(200).json({
      success: true,
      message: 'Déconnexion réussie'
    });
  } catch (error) {
    logger.error('Erreur lors de la déconnexion:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'LOGOUT_FAILED',
        message: 'Erreur lors de la déconnexion'
      }
    });
  }
};

/**
 * Demande de réinitialisation de mot de passe
 * @param {Object} req - Requête Express
 * @param {Object} res - Réponse Express
 */
const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    // Vérifier si l'utilisateur existe
    const user = await User.findOne({ email });
    if (!user) {
      // Pour des raisons de sécurité, ne pas indiquer si l'email existe ou non
      return res.status(200).json({
        success: true,
        message: 'Si cette adresse email est associée à un compte, un email de réinitialisation a été envoyé.'
      });
    }

    // Générer un token de réinitialisation
    const resetToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto
      .createHash('sha256')
      .update(resetToken)
      .digest('hex');

    // Sauvegarder le token dans la base de données
    const tokenDoc = new Token({
      user: user._id,
      token: hashedToken,
      type: 'reset',
      expiresAt: new Date(Date.now() + (60 * 60 * 1000)) // 1 heure
    });

    await tokenDoc.save();

    // Envoyer l'email de réinitialisation
    const resetUrl = `${process.env.FRONTEND_URL}/reset-password/${resetToken}`;
    await emailService.sendPasswordResetEmail(user, resetUrl);

    // Logger l'activité
    logger.logUserActivity(user._id, 'PASSWORD_RESET_REQUEST', { 
      email: user.email,
      ip: req.ip || req.headers['x-forwarded-for'] || '-'
    });

    res.status(200).json({
      success: true,
      message: 'Si cette adresse email est associée à un compte, un email de réinitialisation a été envoyé.'
    });
  } catch (error) {
    logger.error('Erreur lors de la demande de réinitialisation de mot de passe:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'RESET_REQUEST_FAILED',
        message: 'Erreur lors de la demande de réinitialisation de mot de passe'
      }
    });
  }
};

/**
 * Réinitialisation du mot de passe
 * @param {Object} req - Requête Express
 * @param {Object} res - Réponse Express
 */
const resetPassword = async (req, res) => {
  try {
    const { token, password } = req.body;

    // Hasher le token reçu pour le comparer avec celui stocké
    const hashedToken = crypto
      .createHash('sha256')
      .update(token)
      .digest('hex');

    // Rechercher le token dans la base de données
    const tokenDoc = await Token.findOne({
      token: hashedToken,
      type: 'reset',
      expiresAt: { $gt: new Date() }
    });

    if (!tokenDoc) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_TOKEN',
          message: 'Token de réinitialisation invalide ou expiré'
        }
      });
    }

    // Récupérer l'utilisateur
    const user = await User.findById(tokenDoc.user);
    if (!user) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'USER_NOT_FOUND',
          message: 'Utilisateur non trouvé'
        }
      });
    }

    // Mettre à jour le mot de passe
    user.password = password; // Le mot de passe sera hashé dans le middleware pre-save du modèle
    user.tokenVersion += 1; // Invalider tous les tokens existants
    user.failedLoginAttempts = 0;
    user.isLocked = false;
    user.lockUntil = null;
    
    await user.save();

    // Supprimer le token de réinitialisation
    await Token.deleteOne({ _id: tokenDoc._id });

    // Supprimer tous les refresh tokens de l'utilisateur
    await Token.deleteMany({ user: user._id, type: 'refresh' });

    // Envoyer un email de confirmation
    await emailService.sendPasswordChangedEmail(user);

    // Logger l'activité
    logger.logUserActivity(user._id, 'PASSWORD_RESET_COMPLETE', { 
      email: user.email,
      ip: req.ip || req.headers['x-forwarded-for'] || '-'
    });

    res.status(200).json({
      success: true,
      message: 'Mot de passe réinitialisé avec succès'
    });
  } catch (error) {
    logger.error('Erreur lors de la réinitialisation du mot de passe:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'RESET_FAILED',
        message: 'Erreur lors de la réinitialisation du mot de passe'
      }
    });
  }
};

module.exports = {
  register,
  login,
  refreshToken,
  logout,
  forgotPassword,
  resetPassword
};