/**
 * Contrôleur pour la gestion des commandes
 */

const Order = require('../models/order.model');
const Product = require('../models/product.model');
const User = require('../models/user.model');
const Supplier = require('../models/supplier.model');
const logger = require('../utils/logger');
const emailService = require('../services/email.service');
const mongoose = require('mongoose');

/**
 * Récupérer toutes les commandes avec pagination et filtres
 */
exports.getAllOrders = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;
    
    // Construire les filtres
    const filter = {};
    
    // Filtre par statut
    if (req.query.status && ['pending', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded', 'on_hold', 'failed'].includes(req.query.status)) {
      filter.status = req.query.status;
    }
    
    // Filtre par statut de paiement
    if (req.query.paymentStatus && ['pending', 'paid', 'partially_paid', 'refunded', 'partially_refunded', 'failed'].includes(req.query.paymentStatus)) {
      filter.paymentStatus = req.query.paymentStatus;
    }
    
    // Filtre par statut de livraison
    if (req.query.fulfillmentStatus && ['unfulfilled', 'partially_fulfilled', 'fulfilled', 'returned', 'partially_returned'].includes(req.query.fulfillmentStatus)) {
      filter.fulfillmentStatus = req.query.fulfillmentStatus;
    }
    
    // Filtre par client
    if (req.query.customer) {
      filter.customer = req.query.customer;
    }
    
    // Filtre par email
    if (req.query.email) {
      filter.email = new RegExp(req.query.email, 'i');
    }
    
    // Filtre par numéro de commande
    if (req.query.orderNumber) {
      filter.orderNumber = new RegExp(req.query.orderNumber, 'i');
    }
    
    // Filtre par date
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
    
    // Filtre par montant total
    if (req.query.minTotal || req.query.maxTotal) {
      filter.total = {};
      if (req.query.minTotal) filter.total.$gte = parseFloat(req.query.minTotal);
      if (req.query.maxTotal) filter.total.$lte = parseFloat(req.query.maxTotal);
    }
    
    // Filtre par fournisseur
    if (req.query.supplier) {
      filter['items.supplier'] = req.query.supplier;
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
    const orders = await Order.find(filter)
      .populate('customer', 'firstName lastName email')
      .populate('items.product', 'title sku')
      .populate('items.supplier', 'name code')
      .sort(sort)
      .skip(skip)
      .limit(limit);
    
    // Compter le nombre total de commandes pour la pagination
    const total = await Order.countDocuments(filter);
    
    res.status(200).json({
      success: true,
      count: orders.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      data: orders
    });
  } catch (error) {
    logger.error(`Erreur lors de la récupération des commandes: ${error.message}`, { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la récupération des commandes',
      error: error.message
    });
  }
};

/**
 * Récupérer une commande par son ID
 */
exports.getOrderById = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate('customer', 'firstName lastName email phone')
      .populate('items.product', 'title sku images')
      .populate('items.supplier', 'name code contactInfo')
      .populate('history.user', 'firstName lastName');
    
    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Commande non trouvée'
      });
    }
    
    res.status(200).json({
      success: true,
      data: order
    });
  } catch (error) {
    logger.error(`Erreur lors de la récupération de la commande: ${error.message}`, { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la récupération de la commande',
      error: error.message
    });
  }
};

/**
 * Récupérer une commande par son numéro
 */
exports.getOrderByNumber = async (req, res) => {
  try {
    const order = await Order.findOne({ orderNumber: req.params.orderNumber })
      .populate('customer', 'firstName lastName email phone')
      .populate('items.product', 'title sku images')
      .populate('items.supplier', 'name code contactInfo')
      .populate('history.user', 'firstName lastName');
    
    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Commande non trouvée'
      });
    }
    
    res.status(200).json({
      success: true,
      data: order
    });
  } catch (error) {
    logger.error(`Erreur lors de la récupération de la commande: ${error.message}`, { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la récupération de la commande',
      error: error.message
    });
  }
};

/**
 * Créer une nouvelle commande
 */
exports.createOrder = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  
  try {
    const orderData = req.body;
    
    // Vérifier si le client existe
    if (orderData.customer) {
      const customer = await User.findById(orderData.customer);
      if (!customer) {
        return res.status(400).json({
          success: false,
          message: 'Client non trouvé'
        });
      }
    }
    
    // Vérifier et calculer les détails des articles
    if (!orderData.items || orderData.items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'La commande doit contenir au moins un article'
      });
    }
    
    // Récupérer les informations des produits et vérifier le stock
    for (let i = 0; i < orderData.items.length; i++) {
      const item = orderData.items[i];
      const product = await Product.findById(item.product);
      
      if (!product) {
        return res.status(400).json({
          success: false,
          message: `Produit non trouvé: ${item.product}`
        });
      }
      
      // Vérifier le stock
      if (product.stock < item.quantity) {
        return res.status(400).json({
          success: false,
          message: `Stock insuffisant pour le produit: ${product.title}. Disponible: ${product.stock}, Demandé: ${item.quantity}`
        });
      }
      
      // Compléter les informations de l'article
      orderData.items[i].title = product.title;
      orderData.items[i].sku = product.sku;
      orderData.items[i].price = product.price;
      orderData.items[i].costPrice = product.costPrice;
      orderData.items[i].supplier = product.supplier;
      orderData.items[i].supplierProductId = product.supplierProductId;
      
      if (product.images && product.images.length > 0) {
        orderData.items[i].imageUrl = product.images[0].url;
      }
      
      // Mettre à jour le stock du produit
      product.stock -= item.quantity;
      product.stats.sales += item.quantity;
      product.stats.lastSold = new Date();
      await product.save({ session });
    }
    
    // Créer la commande
    const order = new Order(orderData);
    
    // Calculer les totaux
    order.calculateTotals();
    
    // Sauvegarder la commande
    await order.save({ session });
    
    // Mettre à jour les statistiques du client si nécessaire
    if (order.customer) {
      const customer = await User.findById(order.customer);
      if (customer) {
        // Mettre à jour les statistiques du client
        // Cette logique serait implémentée dans le modèle utilisateur
      }
    }
    
    // Envoyer l'email de confirmation de commande
    try {
      await emailService.sendOrderConfirmation(order);
    } catch (emailError) {
      logger.error(`Erreur lors de l'envoi de l'email de confirmation: ${emailError.message}`, { emailError });
      // Ne pas échouer la transaction si l'email échoue
    }
    
    await session.commitTransaction();
    session.endSession();
    
    logger.info(`Nouvelle commande créée: ${order.orderNumber}`, { orderId: order._id });
    
    res.status(201).json({
      success: true,
      message: 'Commande créée avec succès',
      data: order
    });
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    
    logger.error(`Erreur lors de la création de la commande: ${error.message}`, { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la création de la commande',
      error: error.message
    });
  }
};

/**
 * Mettre à jour le statut d'une commande
 */
exports.updateOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, comment } = req.body;
    
    if (!status) {
      return res.status(400).json({
        success: false,
        message: 'Le statut est requis'
      });
    }
    
    // Vérifier si le statut est valide
    const validStatuses = ['pending', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded', 'on_hold', 'failed'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Statut non valide'
      });
    }
    
    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Commande non trouvée'
      });
    }
    
    // Mettre à jour le statut et ajouter à l'historique
    const oldStatus = order.status;
    order.status = status;
    
    // Ajouter à l'historique
    order.history.push({
      date: new Date(),
      status,
      comment: comment || `Statut modifié de ${oldStatus} à ${status}`,
      user: req.user ? req.user._id : null
    });
    
    // Mettre à jour les statuts associés si nécessaire
    if (status === 'shipped') {
      order.fulfillmentStatus = 'fulfilled';
    } else if (status === 'delivered') {
      order.fulfillmentStatus = 'fulfilled';
    } else if (status === 'cancelled') {
      // Remettre les produits en stock
      const session = await mongoose.startSession();
      session.startTransaction();
      
      try {
        for (const item of order.items) {
          const product = await Product.findById(item.product);
          if (product) {
            product.stock += item.quantity;
            await product.save({ session });
          }
        }
        
        await session.commitTransaction();
      } catch (error) {
        await session.abortTransaction();
        throw error;
      } finally {
        session.endSession();
      }
    }
    
    await order.save();
    
    // Envoyer un email de notification au client
    try {
      if (status === 'shipped') {
        await emailService.sendOrderShipped(order);
      } else if (status === 'delivered') {
        await emailService.sendOrderDelivered(order);
      } else if (status === 'cancelled') {
        await emailService.sendOrderCancelled(order);
      }
    } catch (emailError) {
      logger.error(`Erreur lors de l'envoi de l'email de notification: ${emailError.message}`, { emailError });
      // Ne pas échouer la mise à jour si l'email échoue
    }
    
    logger.info(`Statut de la commande mis à jour: ${order.orderNumber}, ${oldStatus} -> ${status}`, { orderId: id });
    
    res.status(200).json({
      success: true,
      message: 'Statut de la commande mis à jour avec succès',
      data: order
    });
  } catch (error) {
    logger.error(`Erreur lors de la mise à jour du statut de la commande: ${error.message}`, { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la mise à jour du statut de la commande',
      error: error.message
    });
  }
};

/**
 * Ajouter des informations de suivi à une commande
 */
exports.addTrackingInfo = async (req, res) => {
  try {
    const { id } = req.params;
    const trackingInfo = req.body;
    
    // Valider les informations de suivi
    if (!trackingInfo.carrier || !trackingInfo.trackingNumber) {
      return res.status(400).json({
        success: false,
        message: 'Le transporteur et le numéro de suivi sont requis'
      });
    }
    
    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Commande non trouvée'
      });
    }
    
    // Ajouter les informations de suivi
    order.shipping.trackingInfo.push({
      carrier: trackingInfo.carrier,
      trackingNumber: trackingInfo.trackingNumber,
      trackingUrl: trackingInfo.trackingUrl,
      estimatedDelivery: trackingInfo.estimatedDelivery,
      shippedDate: new Date(),
      events: [{
        date: new Date(),
        status: 'shipped',
        description: 'Commande expédiée',
        carrier: trackingInfo.carrier
      }]
    });
    
    // Mettre à jour le statut de la commande si nécessaire
    if (order.status === 'processing') {
      order.status = 'shipped';
      order.fulfillmentStatus = 'fulfilled';
      
      // Ajouter à l'historique
      order.history.push({
        date: new Date(),
        status: 'shipped',
        comment: `Commande expédiée via ${trackingInfo.carrier} - ${trackingInfo.trackingNumber}`,
        user: req.user ? req.user._id : null
      });
    }
    
    await order.save();
    
    // Envoyer un email de notification au client
    try {
      await emailService.sendOrderShipped(order);
    } catch (emailError) {
      logger.error(`Erreur lors de l'envoi de l'email de notification d'expédition: ${emailError.message}`, { emailError });
      // Ne pas échouer la mise à jour si l'email échoue
    }
    
    logger.info(`Informations de suivi ajoutées à la commande: ${order.orderNumber}`, { orderId: id });
    
    res.status(200).json({
      success: true,
      message: 'Informations de suivi ajoutées avec succès',
      data: order
    });
  } catch (error) {
    logger.error(`Erreur lors de l'ajout des informations de suivi: ${error.message}`, { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors de l\'ajout des informations de suivi',
      error: error.message
    });
  }
};

/**
 * Ajouter un remboursement à une commande
 */
exports.addRefund = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  
  try {
    const { id } = req.params;
    const { amount, reason, items, transactionId } = req.body;
    
    if (!amount) {
      return res.status(400).json({
        success: false,
        message: 'Le montant du remboursement est requis'
      });
    }
    
    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Commande non trouvée'
      });
    }
    
    // Vérifier que le montant du remboursement ne dépasse pas le total de la commande
    const totalRefunded = order.paymentTransactions
      .filter(t => t.status === 'refunded' || t.status === 'partially_refunded')
      .reduce((sum, t) => sum + t.refundedAmount, 0);
    
    const remainingAmount = order.total - totalRefunded;
    
    if (amount > remainingAmount) {
      return res.status(400).json({
        success: false,
        message: `Le montant du remboursement ne peut pas dépasser le montant restant: ${remainingAmount}`
      });
    }
    
    // Ajouter la transaction de remboursement
    const refundTransaction = {
      transactionId: transactionId || `refund-${Date.now()}`,
      gateway: order.paymentTransactions[0]?.gateway || 'manual',
      amount: amount,
      currency: order.currency,
      status: 'refunded',
      paymentMethod: 'refund',
      date: new Date(),
      metadata: {
        reason,
        items
      }
    };
    
    order.paymentTransactions.push(refundTransaction);
    
    // Mettre à jour le statut de paiement
    if (amount === order.total) {
      order.paymentStatus = 'refunded';
      order.status = 'refunded';
    } else {
      order.paymentStatus = 'partially_refunded';
    }
    
    // Mettre à jour la transaction originale
    const originalTransaction = order.paymentTransactions.find(t => 
      t.status === 'completed' || t.status === 'partially_refunded'
    );
    
    if (originalTransaction) {
      originalTransaction.refundedAmount = (originalTransaction.refundedAmount || 0) + amount;
      originalTransaction.status = originalTransaction.refundedAmount === originalTransaction.amount ? 
        'refunded' : 'partially_refunded';
    }
    
    // Ajouter à l'historique
    order.history.push({
      date: new Date(),
      status: order.status,
      comment: `Remboursement de ${amount} ${order.currency} effectué. Raison: ${reason || 'Non spécifiée'}`,
      user: req.user ? req.user._id : null
    });
    
    // Remettre les produits en stock si des articles sont spécifiés
    if (items && items.length > 0) {
      for (const refundItem of items) {
        const orderItem = order.items.find(item => item._id.toString() === refundItem.itemId);
        if (orderItem) {
          const product = await Product.findById(orderItem.product);
          if (product) {
            product.stock += refundItem.quantity || orderItem.quantity;
            await product.save({ session });
          }
        }
      }
    }
    
    await order.save({ session });
    
    // Envoyer un email de notification au client
    try {
      await emailService.sendRefundConfirmation(order, amount, reason);
    } catch (emailError) {
      logger.error(`Erreur lors de l'envoi de l'email de confirmation de remboursement: ${emailError.message}`, { emailError });
      // Ne pas échouer la mise à jour si l'email échoue
    }
    
    await session.commitTransaction();
    session.endSession();
    
    logger.info(`Remboursement ajouté à la commande: ${order.orderNumber}, montant: ${amount} ${order.currency}`, { orderId: id });
    
    res.status(200).json({
      success: true,
      message: 'Remboursement ajouté avec succès',
      data: order
    });
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    
    logger.error(`Erreur lors de l'ajout du remboursement: ${error.message}`, { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors de l\'ajout du remboursement',
      error: error.message
    });
  }
};

/**
 * Récupérer les commandes d'un client
 */
exports.getCustomerOrders = async (req, res) => {
  try {
    const { customerId } = req.params;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;
    
    // Vérifier si le client existe
    const customer = await User.findById(customerId);
    if (!customer) {
      return res.status(404).json({
        success: false,
        message: 'Client non trouvé'
      });
    }
    
    // Récupérer les commandes du client
    const orders = await Order.find({ customer: customerId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);
    
    const total = await Order.countDocuments({ customer: customerId });
    
    res.status(200).json({
      success: true,
      count: orders.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      data: orders
    });
  } catch (error) {
    logger.error(`Erreur lors de la récupération des commandes du client: ${error.message}`, { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la récupération des commandes du client',
      error: error.message
    });
  }
};

/**
 * Récupérer les statistiques des commandes
 */
exports.getOrderStats = async (req, res) => {
  try {
    // Période de temps (aujourd'hui, cette semaine, ce mois, cette année)
    const period = req.query.period || 'month';
    
    let startDate;
    const now = new Date();
    
    switch (period) {
      case 'today':
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        break;
      case 'week':
        startDate = new Date(now);
        startDate.setDate(now.getDate() - now.getDay());
        startDate.setHours(0, 0, 0, 0);
        break;
      case 'month':
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
        break;
      case 'year':
        startDate = new Date(now.getFullYear(), 0, 1);
        break;
      default:
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    }
    
    // Statistiques générales
    const totalOrders = await Order.countDocuments();
    const totalRevenue = await Order.aggregate([
      { $group: { _id: null, total: { $sum: '$total' } } }
    ]);
    
    // Commandes par statut
    const ordersByStatus = await Order.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);
    
    // Commandes pour la période sélectionnée
    const ordersInPeriod = await Order.countDocuments({ createdAt: { $gte: startDate } });
    const revenueInPeriod = await Order.aggregate([
      { $match: { createdAt: { $gte: startDate } } },
      { $group: { _id: null, total: { $sum: '$total' } } }
    ]);
    
    // Commandes par jour pour la période
    const ordersByDay = await Order.aggregate([
      { $match: { createdAt: { $gte: startDate } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          count: { $sum: 1 },
          revenue: { $sum: '$total' }
        }
      },
      { $sort: { _id: 1 } }
    ]);
    
    // Top produits vendus
    const topProducts = await Order.aggregate([
      { $match: { createdAt: { $gte: startDate } } },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.product',
          title: { $first: '$items.title' },
          sku: { $first: '$items.sku' },
          totalQuantity: { $sum: '$items.quantity' },
          totalRevenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } }
        }
      },
      { $sort: { totalQuantity: -1 } },
      { $limit: 5 }
    ]);
    
    // Top fournisseurs
    const topSuppliers = await Order.aggregate([
      { $match: { createdAt: { $gte: startDate } } },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.supplier',
          totalOrders: { $sum: 1 },
          totalRevenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } }
        }
      },
      { $sort: { totalRevenue: -1 } },
      { $limit: 5 }
    ]);
    
    // Enrichir les données des fournisseurs
    const supplierIds = topSuppliers.map(s => s._id);
    const suppliers = await Supplier.find({ _id: { $in: supplierIds } }, 'name code');
    
    const enrichedTopSuppliers = topSuppliers.map(supplier => {
      const supplierData = suppliers.find(s => s._id.toString() === supplier._id.toString());
      return {
        ...supplier,
        name: supplierData ? supplierData.name : 'Inconnu',
        code: supplierData ? supplierData.code : 'N/A'
      };
    });
    
    res.status(200).json({
      success: true,
      data: {
        totalOrders,
        totalRevenue: totalRevenue.length > 0 ? totalRevenue[0].total : 0,
        ordersByStatus,
        period,
        periodStats: {
          orders: ordersInPeriod,
          revenue: revenueInPeriod.length > 0 ? revenueInPeriod[0].total : 0
        },
        ordersByDay,
        topProducts,
        topSuppliers: enrichedTopSuppliers
      }
    });
  } catch (error) {
    logger.error(`Erreur lors de la récupération des statistiques des commandes: ${error.message}`, { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la récupération des statistiques des commandes',
      error: error.message
    });
  }
};