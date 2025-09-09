/**
 * Contrôleur pour la gestion des utilisateurs
 */

const User = require('../models/user.model');
const Order = require('../models/order.model');
const logger = require('../utils/logger');
const mongoose = require('mongoose');

/**
 * Récupérer tous les utilisateurs avec pagination et filtres
 */
exports.getAllUsers = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;
    
    // Construire les filtres
    const filter = {};
    
    // Filtre par rôle
    if (req.query.role && ['admin', 'customer', 'manager', 'support'].includes(req.query.role)) {
      filter.role = req.query.role;
    }
    
    // Filtre par statut
    if (req.query.status && ['active', 'inactive', 'suspended', 'pending'].includes(req.query.status)) {
      filter.status = req.query.status;
    }
    
    // Filtre par nom
    if (req.query.name) {
      const nameRegex = new RegExp(req.query.name, 'i');
      filter.$or = [
        { firstName: nameRegex },
        { lastName: nameRegex }
      ];
    }
    
    // Filtre par email
    if (req.query.email) {
      filter.email = new RegExp(req.query.email, 'i');
    }
    
    // Filtre par date d'inscription
    if (req.query.startDate || req.query.endDate) {
      filter.createdAt = {};
      if (req.query.startDate) {
        filter.createdAt.$gte = new Date(req.query.startDate);
      }
      if (req.query.endDate) {
        const endDate = new Date(req.query.endDate);
        endDate.setHours(23, 59, 59, 999);
        filter.createdAt.$lte = endDate;
      }
    }
    
    // Tri
    let sort = {};
    if (req.query.sort) {
      const sortField = req.query.sort.startsWith('-') ? 
        req.query.sort.substring(1) : req.query.sort;
      const sortOrder = req.query.sort.startsWith('-') ? -1 : 1;
      sort[sortField] = sortOrder;
    } else {
      sort = { createdAt: -1 };
    }
    
    // Exécuter la requête avec pagination
    const users = await User.find(filter)
      .select('-password -resetPasswordToken -verificationToken')
      .sort(sort)
      .skip(skip)
      .limit(limit);
    
    // Compter le nombre total d'utilisateurs pour la pagination
    const total = await User.countDocuments(filter);
    
    res.status(200).json({
      success: true,
      count: users.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      data: users
    });
  } catch (error) {
    logger.error(`Erreur lors de la récupération des utilisateurs: ${error.message}`, { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la récupération des utilisateurs',
      error: error.message
    });
  }
};

/**
 * Récupérer un utilisateur par son ID
 */
exports.getUserById = async (req, res) => {
  try {
    const user = await User.findById(req.params.id)
      .select('-password -resetPasswordToken -verificationToken');
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Utilisateur non trouvé'
      });
    }
    
    res.status(200).json({
      success: true,
      data: user
    });
  } catch (error) {
    logger.error(`Erreur lors de la récupération de l'utilisateur: ${error.message}`, { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la récupération de l\'utilisateur',
      error: error.message
    });
  }
};

/**
 * Créer un nouvel utilisateur (par l'administrateur)
 */
exports.createUser = async (req, res) => {
  try {
    const userData = req.body;
    
    // Vérifier si l'email existe déjà
    const existingUser = await User.findOne({ email: userData.email });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'Cet email est déjà utilisé'
      });
    }
    
    // Créer l'utilisateur
    const user = new User(userData);
    await user.save();
    
    // Supprimer le mot de passe de la réponse
    const userResponse = user.toObject();
    delete userResponse.password;
    delete userResponse.resetPasswordToken;
    delete userResponse.verificationToken;
    
    logger.info(`Nouvel utilisateur créé: ${user.email}`, { userId: user._id });
    
    res.status(201).json({
      success: true,
      message: 'Utilisateur créé avec succès',
      data: userResponse
    });
  } catch (error) {
    logger.error(`Erreur lors de la création de l'utilisateur: ${error.message}`, { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la création de l\'utilisateur',
      error: error.message
    });
  }
};

/**
 * Mettre à jour un utilisateur
 */
exports.updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;
    
    // Vérifier si l'utilisateur existe
    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Utilisateur non trouvé'
      });
    }
    
    // Vérifier si l'email est modifié et s'il existe déjà
    if (updateData.email && updateData.email !== user.email) {
      const existingUser = await User.findOne({ email: updateData.email });
      if (existingUser) {
        return res.status(400).json({
          success: false,
          message: 'Cet email est déjà utilisé'
        });
      }
    }
    
    // Ne pas permettre la mise à jour du mot de passe via cette route
    if (updateData.password) {
      delete updateData.password;
    }
    
    // Mettre à jour l'utilisateur
    const updatedUser = await User.findByIdAndUpdate(
      id,
      updateData,
      { new: true, runValidators: true }
    ).select('-password -resetPasswordToken -verificationToken');
    
    logger.info(`Utilisateur mis à jour: ${updatedUser.email}`, { userId: id });
    
    res.status(200).json({
      success: true,
      message: 'Utilisateur mis à jour avec succès',
      data: updatedUser
    });
  } catch (error) {
    logger.error(`Erreur lors de la mise à jour de l'utilisateur: ${error.message}`, { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la mise à jour de l\'utilisateur',
      error: error.message
    });
  }
};

/**
 * Supprimer un utilisateur
 */
exports.deleteUser = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  
  try {
    const { id } = req.params;
    
    // Vérifier si l'utilisateur existe
    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Utilisateur non trouvé'
      });
    }
    
    // Vérifier si l'utilisateur a des commandes
    const ordersCount = await Order.countDocuments({ customer: id });
    if (ordersCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Impossible de supprimer cet utilisateur car il a ${ordersCount} commandes associées. Veuillez d'abord anonymiser ou supprimer ces commandes.`
      });
    }
    
    // Supprimer l'utilisateur
    await User.findByIdAndDelete(id, { session });
    
    await session.commitTransaction();
    session.endSession();
    
    logger.info(`Utilisateur supprimé: ${user.email}`, { userId: id });
    
    res.status(200).json({
      success: true,
      message: 'Utilisateur supprimé avec succès'
    });
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    
    logger.error(`Erreur lors de la suppression de l'utilisateur: ${error.message}`, { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la suppression de l\'utilisateur',
      error: error.message
    });
  }
};

/**
 * Mettre à jour le mot de passe d'un utilisateur (par l'administrateur)
 */
exports.updateUserPassword = async (req, res) => {
  try {
    const { id } = req.params;
    const { password } = req.body;
    
    if (!password) {
      return res.status(400).json({
        success: false,
        message: 'Le mot de passe est requis'
      });
    }
    
    // Vérifier si l'utilisateur existe
    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Utilisateur non trouvé'
      });
    }
    
    // Mettre à jour le mot de passe
    user.password = password;
    await user.save();
    
    logger.info(`Mot de passe mis à jour pour l'utilisateur: ${user.email}`, { userId: id });
    
    res.status(200).json({
      success: true,
      message: 'Mot de passe mis à jour avec succès'
    });
  } catch (error) {
    logger.error(`Erreur lors de la mise à jour du mot de passe: ${error.message}`, { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la mise à jour du mot de passe',
      error: error.message
    });
  }
};

/**
 * Mettre à jour le statut d'un utilisateur
 */
exports.updateUserStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    
    if (!status || !['active', 'inactive', 'suspended', 'pending'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Statut non valide'
      });
    }
    
    // Vérifier si l'utilisateur existe
    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Utilisateur non trouvé'
      });
    }
    
    // Mettre à jour le statut
    user.status = status;
    await user.save();
    
    logger.info(`Statut mis à jour pour l'utilisateur: ${user.email}, nouveau statut: ${status}`, { userId: id });
    
    res.status(200).json({
      success: true,
      message: 'Statut mis à jour avec succès',
      data: {
        id: user._id,
        email: user.email,
        status: user.status
      }
    });
  } catch (error) {
    logger.error(`Erreur lors de la mise à jour du statut: ${error.message}`, { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la mise à jour du statut',
      error: error.message
    });
  }
};

/**
 * Ajouter une adresse à un utilisateur
 */
exports.addUserAddress = async (req, res) => {
  try {
    const { id } = req.params;
    const addressData = req.body;
    
    // Valider les données de l'adresse
    if (!addressData.street || !addressData.city || !addressData.postalCode || !addressData.country) {
      return res.status(400).json({
        success: false,
        message: 'Les champs rue, ville, code postal et pays sont requis'
      });
    }
    
    // Vérifier si l'utilisateur existe
    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Utilisateur non trouvé'
      });
    }
    
    // Ajouter l'adresse
    const newAddress = {
      type: addressData.type || 'shipping',
      isDefault: addressData.isDefault || false,
      street: addressData.street,
      street2: addressData.street2,
      city: addressData.city,
      state: addressData.state,
      postalCode: addressData.postalCode,
      country: addressData.country,
      phone: addressData.phone
    };
    
    // Si l'adresse est définie comme par défaut, mettre à jour les autres adresses du même type
    if (newAddress.isDefault) {
      user.addresses.forEach(address => {
        if (address.type === newAddress.type) {
          address.isDefault = false;
        }
      });
    }
    
    user.addresses.push(newAddress);
    await user.save();
    
    logger.info(`Adresse ajoutée pour l'utilisateur: ${user.email}`, { userId: id });
    
    res.status(200).json({
      success: true,
      message: 'Adresse ajoutée avec succès',
      data: user.addresses[user.addresses.length - 1]
    });
  } catch (error) {
    logger.error(`Erreur lors de l'ajout de l'adresse: ${error.message}`, { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors de l\'ajout de l\'adresse',
      error: error.message
    });
  }
};

/**
 * Mettre à jour une adresse d'un utilisateur
 */
exports.updateUserAddress = async (req, res) => {
  try {
    const { id, addressId } = req.params;
    const addressData = req.body;
    
    // Vérifier si l'utilisateur existe
    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Utilisateur non trouvé'
      });
    }
    
    // Trouver l'adresse à mettre à jour
    const addressIndex = user.addresses.findIndex(addr => addr._id.toString() === addressId);
    if (addressIndex === -1) {
      return res.status(404).json({
        success: false,
        message: 'Adresse non trouvée'
      });
    }
    
    // Mettre à jour l'adresse
    const address = user.addresses[addressIndex];
    
    if (addressData.street) address.street = addressData.street;
    if (addressData.street2 !== undefined) address.street2 = addressData.street2;
    if (addressData.city) address.city = addressData.city;
    if (addressData.state !== undefined) address.state = addressData.state;
    if (addressData.postalCode) address.postalCode = addressData.postalCode;
    if (addressData.country) address.country = addressData.country;
    if (addressData.phone !== undefined) address.phone = addressData.phone;
    if (addressData.type) address.type = addressData.type;
    
    // Si l'adresse est définie comme par défaut, mettre à jour les autres adresses du même type
    if (addressData.isDefault === true) {
      user.addresses.forEach((addr, index) => {
        if (index !== addressIndex && addr.type === address.type) {
          addr.isDefault = false;
        }
      });
      address.isDefault = true;
    }
    
    await user.save();
    
    logger.info(`Adresse mise à jour pour l'utilisateur: ${user.email}`, { userId: id, addressId });
    
    res.status(200).json({
      success: true,
      message: 'Adresse mise à jour avec succès',
      data: address
    });
  } catch (error) {
    logger.error(`Erreur lors de la mise à jour de l'adresse: ${error.message}`, { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la mise à jour de l\'adresse',
      error: error.message
    });
  }
};

/**
 * Supprimer une adresse d'un utilisateur
 */
exports.deleteUserAddress = async (req, res) => {
  try {
    const { id, addressId } = req.params;
    
    // Vérifier si l'utilisateur existe
    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Utilisateur non trouvé'
      });
    }
    
    // Trouver l'adresse à supprimer
    const addressIndex = user.addresses.findIndex(addr => addr._id.toString() === addressId);
    if (addressIndex === -1) {
      return res.status(404).json({
        success: false,
        message: 'Adresse non trouvée'
      });
    }
    
    // Vérifier si c'est la seule adresse par défaut de ce type
    const addressToDelete = user.addresses[addressIndex];
    if (addressToDelete.isDefault) {
      const sameTypeAddresses = user.addresses.filter(
        addr => addr.type === addressToDelete.type && addr._id.toString() !== addressId
      );
      
      if (sameTypeAddresses.length > 0) {
        // Définir la première adresse du même type comme adresse par défaut
        sameTypeAddresses[0].isDefault = true;
      }
    }
    
    // Supprimer l'adresse
    user.addresses.splice(addressIndex, 1);
    await user.save();
    
    logger.info(`Adresse supprimée pour l'utilisateur: ${user.email}`, { userId: id, addressId });
    
    res.status(200).json({
      success: true,
      message: 'Adresse supprimée avec succès'
    });
  } catch (error) {
    logger.error(`Erreur lors de la suppression de l'adresse: ${error.message}`, { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la suppression de l\'adresse',
      error: error.message
    });
  }
};

/**
 * Récupérer les statistiques des utilisateurs
 */
exports.getUserStats = async (req, res) => {
  try {
    // Nombre total d'utilisateurs
    const totalUsers = await User.countDocuments();
    
    // Utilisateurs par rôle
    const usersByRole = await User.aggregate([
      { $group: { _id: '$role', count: { $sum: 1 } } }
    ]);
    
    // Utilisateurs par statut
    const usersByStatus = await User.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);
    
    // Utilisateurs par pays
    const usersByCountry = await User.aggregate([
      { $unwind: '$addresses' },
      { $group: { _id: '$addresses.country', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 }
    ]);
    
    // Nouveaux utilisateurs par mois (12 derniers mois)
    const twelveMonthsAgo = new Date();
    twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 11);
    twelveMonthsAgo.setDate(1);
    twelveMonthsAgo.setHours(0, 0, 0, 0);
    
    const newUsersByMonth = await User.aggregate([
      { $match: { createdAt: { $gte: twelveMonthsAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);
    
    // Top clients par nombre de commandes
    const topCustomersByOrders = await Order.aggregate([
      { $group: { _id: '$customer', orderCount: { $sum: 1 } } },
      { $sort: { orderCount: -1 } },
      { $limit: 5 }
    ]);
    
    // Top clients par montant dépensé
    const topCustomersBySpending = await Order.aggregate([
      { $group: { _id: '$customer', totalSpent: { $sum: '$total' } } },
      { $sort: { totalSpent: -1 } },
      { $limit: 5 }
    ]);
    
    // Enrichir les données des clients
    const customerIds = [...new Set([
      ...topCustomersByOrders.map(c => c._id),
      ...topCustomersBySpending.map(c => c._id)
    ])];
    
    const customers = await User.find(
      { _id: { $in: customerIds } },
      'firstName lastName email'
    );
    
    const enrichedTopCustomersByOrders = topCustomersByOrders.map(customer => {
      const customerData = customers.find(c => c._id.toString() === customer._id?.toString());
      return {
        ...customer,
        firstName: customerData?.firstName || 'Inconnu',
        lastName: customerData?.lastName || '',
        email: customerData?.email || 'inconnu@example.com'
      };
    });
    
    const enrichedTopCustomersBySpending = topCustomersBySpending.map(customer => {
      const customerData = customers.find(c => c._id.toString() === customer._id?.toString());
      return {
        ...customer,
        firstName: customerData?.firstName || 'Inconnu',
        lastName: customerData?.lastName || '',
        email: customerData?.email || 'inconnu@example.com'
      };
    });
    
    res.status(200).json({
      success: true,
      data: {
        totalUsers,
        usersByRole,
        usersByStatus,
        usersByCountry,
        newUsersByMonth,
        topCustomersByOrders: enrichedTopCustomersByOrders,
        topCustomersBySpending: enrichedTopCustomersBySpending
      }
    });
  } catch (error) {
    logger.error(`Erreur lors de la récupération des statistiques des utilisateurs: ${error.message}`, { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la récupération des statistiques des utilisateurs',
      error: error.message
    });
  }
};