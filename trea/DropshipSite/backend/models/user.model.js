/**
 * Modèle utilisateur pour l'application de dropshipping
 */

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const Schema = mongoose.Schema;

const userSchema = new Schema({
  firstName: {
    type: String,
    required: [true, 'Le prénom est requis'],
    trim: true,
    minlength: [2, 'Le prénom doit contenir au moins 2 caractères'],
    maxlength: [50, 'Le prénom ne peut pas dépasser 50 caractères']
  },
  lastName: {
    type: String,
    required: [true, 'Le nom est requis'],
    trim: true,
    minlength: [2, 'Le nom doit contenir au moins 2 caractères'],
    maxlength: [50, 'Le nom ne peut pas dépasser 50 caractères']
  },
  email: {
    type: String,
    required: [true, 'L\'email est requis'],
    unique: true,
    trim: true,
    lowercase: true,
    match: [/^\S+@\S+\.\S+$/, 'Veuillez fournir une adresse email valide']
  },
  password: {
    type: String,
    required: [true, 'Le mot de passe est requis'],
    minlength: [8, 'Le mot de passe doit contenir au moins 8 caractères'],
    select: false // Ne pas inclure par défaut dans les requêtes
  },
  role: {
    type: String,
    enum: ['user', 'admin'],
    default: 'user'
  },
  phone: {
    type: String,
    trim: true
  },
  companyName: {
    type: String,
    trim: true,
    maxlength: [100, 'Le nom de l\'entreprise ne peut pas dépasser 100 caractères']
  },
  isActive: {
    type: Boolean,
    default: true
  },
  isLocked: {
    type: Boolean,
    default: false
  },
  lockUntil: {
    type: Date,
    default: null
  },
  failedLoginAttempts: {
    type: Number,
    default: 0
  },
  lastLogin: {
    type: Date
  },
  tokenVersion: {
    type: Number,
    default: 0
  },
  preferences: {
    language: {
      type: String,
      enum: ['fr', 'en'],
      default: 'fr'
    },
    currency: {
      type: String,
      enum: ['EUR', 'USD', 'GBP'],
      default: 'EUR'
    },
    notifications: {
      email: {
        type: Boolean,
        default: true
      },
      orderUpdates: {
        type: Boolean,
        default: true
      },
      marketing: {
        type: Boolean,
        default: false
      }
    },
    dashboard: {
      defaultView: {
        type: String,
        enum: ['overview', 'orders', 'products'],
        default: 'overview'
      }
    }
  },
  shippingAddresses: [{
    name: String,
    street: String,
    city: String,
    state: String,
    postalCode: String,
    country: String,
    phone: String,
    isDefault: {
      type: Boolean,
      default: false
    }
  }],
  billingAddresses: [{
    name: String,
    street: String,
    city: String,
    state: String,
    postalCode: String,
    country: String,
    phone: String,
    isDefault: {
      type: Boolean,
      default: false
    }
  }],
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Index pour la recherche rapide par email
userSchema.index({ email: 1 });

// Middleware pour hasher le mot de passe avant l'enregistrement
userSchema.pre('save', async function(next) {
  // Seulement hasher le mot de passe s'il a été modifié (ou est nouveau)
  if (!this.isModified('password')) return next();
  
  try {
    // Générer un sel
    const salt = await bcrypt.genSalt(10);
    // Hasher le mot de passe avec le sel
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Méthode pour comparer les mots de passe
userSchema.methods.comparePassword = async function(candidatePassword) {
  try {
    return await bcrypt.compare(candidatePassword, this.password);
  } catch (error) {
    throw new Error(error);
  }
};

// Méthode pour obtenir le nom complet
userSchema.virtual('fullName').get(function() {
  return `${this.firstName} ${this.lastName}`;
});

// Méthode pour vérifier si le compte est verrouillé
userSchema.methods.isAccountLocked = function() {
  // Si le compte n'est pas verrouillé, retourner false
  if (!this.isLocked) return false;
  
  // Si le compte est verrouillé mais que la période de verrouillage est passée
  if (this.lockUntil && this.lockUntil < new Date()) {
    // Déverrouiller automatiquement le compte
    this.isLocked = false;
    this.lockUntil = null;
    this.save();
    return false;
  }
  
  // Le compte est verrouillé et la période de verrouillage n'est pas terminée
  return true;
};

// Méthode pour obtenir l'adresse de livraison par défaut
userSchema.methods.getDefaultShippingAddress = function() {
  return this.shippingAddresses.find(addr => addr.isDefault) || this.shippingAddresses[0];
};

// Méthode pour obtenir l'adresse de facturation par défaut
userSchema.methods.getDefaultBillingAddress = function() {
  return this.billingAddresses.find(addr => addr.isDefault) || this.billingAddresses[0];
};

const User = mongoose.model('User', userSchema);

module.exports = User;