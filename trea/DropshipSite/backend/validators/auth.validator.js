/**
 * Validateurs pour les routes d'authentification
 * Utilise Joi pour la validation des données
 */

const Joi = require('joi');

// Schéma de validation pour l'enregistrement d'un utilisateur
const register = Joi.object({
  firstName: Joi.string().min(2).max(50).required()
    .messages({
      'string.min': 'Le prénom doit contenir au moins {#limit} caractères',
      'string.max': 'Le prénom ne peut pas dépasser {#limit} caractères',
      'any.required': 'Le prénom est requis'
    }),
  lastName: Joi.string().min(2).max(50).required()
    .messages({
      'string.min': 'Le nom doit contenir au moins {#limit} caractères',
      'string.max': 'Le nom ne peut pas dépasser {#limit} caractères',
      'any.required': 'Le nom est requis'
    }),
  email: Joi.string().email().required()
    .messages({
      'string.email': 'Veuillez fournir une adresse email valide',
      'any.required': 'L\'email est requis'
    }),
  password: Joi.string().min(8).max(100).pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/).required()
    .messages({
      'string.min': 'Le mot de passe doit contenir au moins {#limit} caractères',
      'string.max': 'Le mot de passe ne peut pas dépasser {#limit} caractères',
      'string.pattern.base': 'Le mot de passe doit contenir au moins une lettre majuscule, une lettre minuscule, un chiffre et un caractère spécial',
      'any.required': 'Le mot de passe est requis'
    }),
  confirmPassword: Joi.string().valid(Joi.ref('password')).required()
    .messages({
      'any.only': 'Les mots de passe ne correspondent pas',
      'any.required': 'La confirmation du mot de passe est requise'
    }),
  phone: Joi.string().pattern(/^[+]?[(]?[0-9]{3}[)]?[-\s.]?[0-9]{3}[-\s.]?[0-9]{4,6}$/).optional()
    .messages({
      'string.pattern.base': 'Veuillez fournir un numéro de téléphone valide'
    }),
  companyName: Joi.string().max(100).optional(),
  acceptTerms: Joi.boolean().valid(true).required()
    .messages({
      'any.only': 'Vous devez accepter les conditions d\'utilisation',
      'any.required': 'L\'acceptation des conditions est requise'
    })
});

// Schéma de validation pour la connexion
const login = Joi.object({
  email: Joi.string().email().required()
    .messages({
      'string.email': 'Veuillez fournir une adresse email valide',
      'any.required': 'L\'email est requis'
    }),
  password: Joi.string().required()
    .messages({
      'any.required': 'Le mot de passe est requis'
    }),
  rememberMe: Joi.boolean().optional()
});

// Schéma de validation pour le rafraîchissement du token
const refresh = Joi.object({
  refreshToken: Joi.string().required()
    .messages({
      'any.required': 'Le token de rafraîchissement est requis'
    })
});

// Schéma de validation pour la demande de réinitialisation de mot de passe
const forgotPassword = Joi.object({
  email: Joi.string().email().required()
    .messages({
      'string.email': 'Veuillez fournir une adresse email valide',
      'any.required': 'L\'email est requis'
    })
});

// Schéma de validation pour la réinitialisation de mot de passe
const resetPassword = Joi.object({
  token: Joi.string().required()
    .messages({
      'any.required': 'Le token de réinitialisation est requis'
    }),
  password: Joi.string().min(8).max(100).pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/).required()
    .messages({
      'string.min': 'Le mot de passe doit contenir au moins {#limit} caractères',
      'string.max': 'Le mot de passe ne peut pas dépasser {#limit} caractères',
      'string.pattern.base': 'Le mot de passe doit contenir au moins une lettre majuscule, une lettre minuscule, un chiffre et un caractère spécial',
      'any.required': 'Le mot de passe est requis'
    }),
  confirmPassword: Joi.string().valid(Joi.ref('password')).required()
    .messages({
      'any.only': 'Les mots de passe ne correspondent pas',
      'any.required': 'La confirmation du mot de passe est requise'
    })
});

// Schéma de validation pour la mise à jour du profil
const updateProfile = Joi.object({
  firstName: Joi.string().min(2).max(50).optional()
    .messages({
      'string.min': 'Le prénom doit contenir au moins {#limit} caractères',
      'string.max': 'Le prénom ne peut pas dépasser {#limit} caractères'
    }),
  lastName: Joi.string().min(2).max(50).optional()
    .messages({
      'string.min': 'Le nom doit contenir au moins {#limit} caractères',
      'string.max': 'Le nom ne peut pas dépasser {#limit} caractères'
    }),
  phone: Joi.string().pattern(/^[+]?[(]?[0-9]{3}[)]?[-\s.]?[0-9]{3}[-\s.]?[0-9]{4,6}$/).optional()
    .messages({
      'string.pattern.base': 'Veuillez fournir un numéro de téléphone valide'
    }),
  companyName: Joi.string().max(100).optional(),
  currentPassword: Joi.string().optional(),
  newPassword: Joi.string().min(8).max(100).pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/).optional()
    .messages({
      'string.min': 'Le mot de passe doit contenir au moins {#limit} caractères',
      'string.max': 'Le mot de passe ne peut pas dépasser {#limit} caractères',
      'string.pattern.base': 'Le mot de passe doit contenir au moins une lettre majuscule, une lettre minuscule, un chiffre et un caractère spécial'
    }),
  confirmNewPassword: Joi.string().valid(Joi.ref('newPassword')).optional()
    .messages({
      'any.only': 'Les mots de passe ne correspondent pas'
    })
}).with('newPassword', ['currentPassword', 'confirmNewPassword']);

module.exports = {
  register,
  login,
  refresh,
  forgotPassword,
  resetPassword,
  updateProfile
};