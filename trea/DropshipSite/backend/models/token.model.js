/**
 * Modèle de token pour l'authentification et la réinitialisation de mot de passe
 */

const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const tokenSchema = new Schema({
  user: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  token: {
    type: String,
    required: true
  },
  type: {
    type: String,
    enum: ['refresh', 'reset', 'verification'],
    required: true
  },
  expiresAt: {
    type: Date,
    required: true
  },
  createdAt: {
    type: Date,
    default: Date.now,
    expires: '30d' // Supprime automatiquement les documents après 30 jours
  }
});

// Index pour la recherche rapide par token et type
tokenSchema.index({ token: 1, type: 1 });

// Index pour la recherche rapide par utilisateur et type
tokenSchema.index({ user: 1, type: 1 });

// Index TTL pour supprimer automatiquement les tokens expirés
tokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Méthode pour vérifier si le token est expiré
tokenSchema.methods.isExpired = function() {
  return this.expiresAt < new Date();
};

const Token = mongoose.model('Token', tokenSchema);

module.exports = Token;