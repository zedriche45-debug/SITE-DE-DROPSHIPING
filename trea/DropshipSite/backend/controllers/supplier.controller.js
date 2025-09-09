/**
 * Contrôleur pour la gestion des fournisseurs
 */

const Supplier = require('../models/supplier.model');
const Product = require('../models/product.model');
const logger = require('../utils/logger');
const mongoose = require('mongoose');

/**
 * Récupérer tous les fournisseurs avec pagination et filtres
 */
exports.getAllSuppliers = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;
    
    // Construire les filtres
    const filter = {};
    
    // Filtre par statut
    if (req.query.status && ['active', 'inactive', 'pending', 'suspended'].includes(req.query.status)) {
      filter.status = req.query.status;
    }
    
    // Filtre par nom
    if (req.query.name) {
      filter.name = new RegExp(req.query.name, 'i');
    }
    
    // Filtre par code
    if (req.query.code) {
      filter.code = new RegExp(req.query.code, 'i');
    }
    
    // Filtre par pays
    if (req.query.country) {
      filter['address.country'] = req.query.country;
    }
    
    // Filtre par type d'intégration
    if (req.query.integrationType) {
      filter['apiConfig.type'] = req.query.integrationType;
    }
    
    // Tri
    let sort = {};
    if (req.query.sort) {
      const sortField = req.query.sort.startsWith('-') ? 
        req.query.sort.substring(1) : req.query.sort;
      const sortOrder = req.query.sort.startsWith('-') ? -1 : 1;
      sort[sortField] = sortOrder;
    } else {
      sort = { name: 1 };
    }
    
    // Exécuter la requête avec pagination
    const suppliers = await Supplier.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit);
    
    // Compter le nombre total de fournisseurs pour la pagination
    const total = await Supplier.countDocuments(filter);
    
    res.status(200).json({
      success: true,
      count: suppliers.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      data: suppliers
    });
  } catch (error) {
    logger.error(`Erreur lors de la récupération des fournisseurs: ${error.message}`, { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la récupération des fournisseurs',
      error: error.message
    });
  }
};

/**
 * Récupérer un fournisseur par son ID
 */
exports.getSupplierById = async (req, res) => {
  try {
    const supplier = await Supplier.findById(req.params.id);
    
    if (!supplier) {
      return res.status(404).json({
        success: false,
        message: 'Fournisseur non trouvé'
      });
    }
    
    res.status(200).json({
      success: true,
      data: supplier
    });
  } catch (error) {
    logger.error(`Erreur lors de la récupération du fournisseur: ${error.message}`, { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la récupération du fournisseur',
      error: error.message
    });
  }
};

/**
 * Créer un nouveau fournisseur
 */
exports.createSupplier = async (req, res) => {
  try {
    const supplierData = req.body;
    
    // Vérifier si le code du fournisseur existe déjà
    if (supplierData.code) {
      const existingSupplier = await Supplier.findOne({ code: supplierData.code });
      if (existingSupplier) {
        return res.status(400).json({
          success: false,
          message: `Un fournisseur avec le code ${supplierData.code} existe déjà`
        });
      }
    }
    
    // Créer le fournisseur
    const supplier = new Supplier(supplierData);
    await supplier.save();
    
    logger.info(`Nouveau fournisseur créé: ${supplier.name}`, { supplierId: supplier._id });
    
    res.status(201).json({
      success: true,
      message: 'Fournisseur créé avec succès',
      data: supplier
    });
  } catch (error) {
    logger.error(`Erreur lors de la création du fournisseur: ${error.message}`, { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la création du fournisseur',
      error: error.message
    });
  }
};

/**
 * Mettre à jour un fournisseur
 */
exports.updateSupplier = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;
    
    // Vérifier si le fournisseur existe
    const supplier = await Supplier.findById(id);
    if (!supplier) {
      return res.status(404).json({
        success: false,
        message: 'Fournisseur non trouvé'
      });
    }
    
    // Vérifier si le code est modifié et s'il existe déjà
    if (updateData.code && updateData.code !== supplier.code) {
      const existingSupplier = await Supplier.findOne({ code: updateData.code });
      if (existingSupplier && existingSupplier._id.toString() !== id) {
        return res.status(400).json({
          success: false,
          message: `Un fournisseur avec le code ${updateData.code} existe déjà`
        });
      }
    }
    
    // Mettre à jour le fournisseur
    const updatedSupplier = await Supplier.findByIdAndUpdate(
      id,
      updateData,
      { new: true, runValidators: true }
    );
    
    logger.info(`Fournisseur mis à jour: ${updatedSupplier.name}`, { supplierId: id });
    
    res.status(200).json({
      success: true,
      message: 'Fournisseur mis à jour avec succès',
      data: updatedSupplier
    });
  } catch (error) {
    logger.error(`Erreur lors de la mise à jour du fournisseur: ${error.message}`, { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la mise à jour du fournisseur',
      error: error.message
    });
  }
};

/**
 * Supprimer un fournisseur
 */
exports.deleteSupplier = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  
  try {
    const { id } = req.params;
    
    // Vérifier si le fournisseur existe
    const supplier = await Supplier.findById(id);
    if (!supplier) {
      return res.status(404).json({
        success: false,
        message: 'Fournisseur non trouvé'
      });
    }
    
    // Vérifier si des produits sont associés à ce fournisseur
    const productsCount = await Product.countDocuments({ supplier: id });
    if (productsCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Impossible de supprimer ce fournisseur car ${productsCount} produits y sont associés. Veuillez d'abord supprimer ou réaffecter ces produits.`
      });
    }
    
    // Supprimer le fournisseur
    await Supplier.findByIdAndDelete(id, { session });
    
    await session.commitTransaction();
    session.endSession();
    
    logger.info(`Fournisseur supprimé: ${supplier.name}`, { supplierId: id });
    
    res.status(200).json({
      success: true,
      message: 'Fournisseur supprimé avec succès'
    });
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    
    logger.error(`Erreur lors de la suppression du fournisseur: ${error.message}`, { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la suppression du fournisseur',
      error: error.message
    });
  }
};

/**
 * Tester la connexion API avec un fournisseur
 */
exports.testApiConnection = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Vérifier si le fournisseur existe
    const supplier = await Supplier.findById(id);
    if (!supplier) {
      return res.status(404).json({
        success: false,
        message: 'Fournisseur non trouvé'
      });
    }
    
    // Vérifier si la configuration API existe
    if (!supplier.apiConfig || !supplier.apiConfig.type) {
      return res.status(400).json({
        success: false,
        message: 'Ce fournisseur n\'a pas de configuration API'
      });
    }
    
    // Tester la connexion en fonction du type d'API
    let connectionResult;
    
    switch (supplier.apiConfig.type) {
      case 'rest':
        // Logique pour tester une API REST
        connectionResult = await testRestApiConnection(supplier);
        break;
      case 'soap':
        // Logique pour tester une API SOAP
        connectionResult = await testSoapApiConnection(supplier);
        break;
      case 'ftp':
        // Logique pour tester une connexion FTP
        connectionResult = await testFtpConnection(supplier);
        break;
      case 'csv':
        // Logique pour tester un import CSV
        connectionResult = await testCsvImport(supplier);
        break;
      default:
        return res.status(400).json({
          success: false,
          message: `Type d'API non pris en charge: ${supplier.apiConfig.type}`
        });
    }
    
    // Mettre à jour la date du dernier test
    supplier.apiConfig.lastTested = new Date();
    supplier.apiConfig.lastTestResult = connectionResult.success;
    await supplier.save();
    
    if (connectionResult.success) {
      logger.info(`Test de connexion API réussi pour le fournisseur: ${supplier.name}`, { supplierId: id });
      
      res.status(200).json({
        success: true,
        message: 'Connexion API testée avec succès',
        data: connectionResult
      });
    } else {
      logger.warn(`Échec du test de connexion API pour le fournisseur: ${supplier.name}`, { 
        supplierId: id,
        error: connectionResult.error 
      });
      
      res.status(200).json({
        success: false,
        message: 'Échec du test de connexion API',
        error: connectionResult.error,
        data: connectionResult
      });
    }
  } catch (error) {
    logger.error(`Erreur lors du test de connexion API: ${error.message}`, { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors du test de connexion API',
      error: error.message
    });
  }
};

/**
 * Synchroniser les produits avec un fournisseur
 */
exports.syncProducts = async (req, res) => {
  try {
    const { id } = req.params;
    const options = req.body || {};
    
    // Vérifier si le fournisseur existe
    const supplier = await Supplier.findById(id);
    if (!supplier) {
      return res.status(404).json({
        success: false,
        message: 'Fournisseur non trouvé'
      });
    }
    
    // Vérifier si la configuration API existe
    if (!supplier.apiConfig || !supplier.apiConfig.type) {
      return res.status(400).json({
        success: false,
        message: 'Ce fournisseur n\'a pas de configuration API'
      });
    }
    
    // Démarrer la synchronisation en fonction du type d'API
    let syncResult;
    
    switch (supplier.apiConfig.type) {
      case 'rest':
        // Logique pour synchroniser via API REST
        syncResult = await syncRestApiProducts(supplier, options);
        break;
      case 'soap':
        // Logique pour synchroniser via API SOAP
        syncResult = await syncSoapApiProducts(supplier, options);
        break;
      case 'ftp':
        // Logique pour synchroniser via FTP
        syncResult = await syncFtpProducts(supplier, options);
        break;
      case 'csv':
        // Logique pour synchroniser via import CSV
        syncResult = await syncCsvProducts(supplier, options);
        break;
      default:
        return res.status(400).json({
          success: false,
          message: `Type d'API non pris en charge: ${supplier.apiConfig.type}`
        });
    }
    
    // Mettre à jour les dates de synchronisation
    supplier.sync.lastSyncAttempt = new Date();
    if (syncResult.success) {
      supplier.sync.lastSuccessfulSync = new Date();
      supplier.sync.syncStatus = 'success';
    } else {
      supplier.sync.syncStatus = 'failed';
      supplier.sync.lastSyncError = syncResult.error;
    }
    
    supplier.sync.totalProducts = syncResult.totalProducts || supplier.sync.totalProducts;
    supplier.sync.newProducts = syncResult.newProducts || 0;
    supplier.sync.updatedProducts = syncResult.updatedProducts || 0;
    supplier.sync.failedProducts = syncResult.failedProducts || 0;
    
    await supplier.save();
    
    if (syncResult.success) {
      logger.info(`Synchronisation des produits réussie pour le fournisseur: ${supplier.name}`, { 
        supplierId: id,
        stats: {
          total: syncResult.totalProducts,
          new: syncResult.newProducts,
          updated: syncResult.updatedProducts,
          failed: syncResult.failedProducts
        }
      });
      
      res.status(200).json({
        success: true,
        message: 'Synchronisation des produits effectuée avec succès',
        data: syncResult
      });
    } else {
      logger.warn(`Échec de la synchronisation des produits pour le fournisseur: ${supplier.name}`, { 
        supplierId: id,
        error: syncResult.error 
      });
      
      res.status(200).json({
        success: false,
        message: 'Échec de la synchronisation des produits',
        error: syncResult.error,
        data: syncResult
      });
    }
  } catch (error) {
    logger.error(`Erreur lors de la synchronisation des produits: ${error.message}`, { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la synchronisation des produits',
      error: error.message
    });
  }
};

/**
 * Récupérer les statistiques des fournisseurs
 */
exports.getSupplierStats = async (req, res) => {
  try {
    // Nombre total de fournisseurs
    const totalSuppliers = await Supplier.countDocuments();
    
    // Fournisseurs par statut
    const suppliersByStatus = await Supplier.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);
    
    // Fournisseurs par pays
    const suppliersByCountry = await Supplier.aggregate([
      { $group: { _id: '$address.country', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 }
    ]);
    
    // Fournisseurs par type d'intégration
    const suppliersByIntegrationType = await Supplier.aggregate([
      { $group: { _id: '$apiConfig.type', count: { $sum: 1 } } }
    ]);
    
    // Fournisseurs avec le plus de produits
    const topSuppliersByProducts = await Product.aggregate([
      { $group: { _id: '$supplier', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 5 }
    ]);
    
    // Enrichir les données des fournisseurs
    const supplierIds = topSuppliersByProducts.map(s => s._id);
    const suppliers = await Supplier.find({ _id: { $in: supplierIds } }, 'name code');
    
    const enrichedTopSuppliers = topSuppliersByProducts.map(supplier => {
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
        totalSuppliers,
        suppliersByStatus,
        suppliersByCountry,
        suppliersByIntegrationType,
        topSuppliersByProducts: enrichedTopSuppliers
      }
    });
  } catch (error) {
    logger.error(`Erreur lors de la récupération des statistiques des fournisseurs: ${error.message}`, { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la récupération des statistiques des fournisseurs',
      error: error.message
    });
  }
};

// Fonctions utilitaires pour les tests de connexion et la synchronisation

/**
 * Tester une connexion API REST
 * @param {Object} supplier - Le fournisseur à tester
 * @returns {Object} - Résultat du test
 */
async function testRestApiConnection(supplier) {
  // Cette fonction serait implémentée avec la logique réelle de test d'API REST
  // Pour l'exemple, nous retournons un résultat simulé
  try {
    // Simulation d'un test d'API
    return {
      success: true,
      message: 'Connexion API REST établie avec succès',
      details: {
        endpoint: supplier.apiConfig.endpoint,
        responseTime: '120ms',
        apiVersion: '1.0'
      }
    };
  } catch (error) {
    return {
      success: false,
      error: error.message,
      details: {
        endpoint: supplier.apiConfig.endpoint
      }
    };
  }
}

/**
 * Tester une connexion API SOAP
 * @param {Object} supplier - Le fournisseur à tester
 * @returns {Object} - Résultat du test
 */
async function testSoapApiConnection(supplier) {
  // Simulation d'un test d'API SOAP
  try {
    return {
      success: true,
      message: 'Connexion API SOAP établie avec succès',
      details: {
        wsdl: supplier.apiConfig.endpoint,
        responseTime: '150ms'
      }
    };
  } catch (error) {
    return {
      success: false,
      error: error.message,
      details: {
        wsdl: supplier.apiConfig.endpoint
      }
    };
  }
}

/**
 * Tester une connexion FTP
 * @param {Object} supplier - Le fournisseur à tester
 * @returns {Object} - Résultat du test
 */
async function testFtpConnection(supplier) {
  // Simulation d'un test de connexion FTP
  try {
    return {
      success: true,
      message: 'Connexion FTP établie avec succès',
      details: {
        host: supplier.apiConfig.endpoint,
        directory: supplier.apiConfig.credentials.directory
      }
    };
  } catch (error) {
    return {
      success: false,
      error: error.message,
      details: {
        host: supplier.apiConfig.endpoint
      }
    };
  }
}

/**
 * Tester un import CSV
 * @param {Object} supplier - Le fournisseur à tester
 * @returns {Object} - Résultat du test
 */
async function testCsvImport(supplier) {
  // Simulation d'un test d'import CSV
  try {
    return {
      success: true,
      message: 'Test d\'import CSV réussi',
      details: {
        format: 'CSV',
        delimiter: supplier.apiConfig.settings?.delimiter || ',',
        encoding: supplier.apiConfig.settings?.encoding || 'UTF-8'
      }
    };
  } catch (error) {
    return {
      success: false,
      error: error.message,
      details: {
        format: 'CSV'
      }
    };
  }
}

/**
 * Synchroniser les produits via API REST
 * @param {Object} supplier - Le fournisseur
 * @param {Object} options - Options de synchronisation
 * @returns {Object} - Résultat de la synchronisation
 */
async function syncRestApiProducts(supplier, options) {
  // Cette fonction serait implémentée avec la logique réelle de synchronisation via API REST
  // Pour l'exemple, nous retournons un résultat simulé
  try {
    // Simulation d'une synchronisation
    return {
      success: true,
      message: 'Synchronisation via API REST effectuée avec succès',
      totalProducts: 150,
      newProducts: 10,
      updatedProducts: 35,
      failedProducts: 2,
      details: {
        endpoint: supplier.apiConfig.endpoint,
        duration: '45s'
      }
    };
  } catch (error) {
    return {
      success: false,
      error: error.message,
      totalProducts: 0,
      newProducts: 0,
      updatedProducts: 0,
      failedProducts: 0,
      details: {
        endpoint: supplier.apiConfig.endpoint
      }
    };
  }
}

/**
 * Synchroniser les produits via API SOAP
 * @param {Object} supplier - Le fournisseur
 * @param {Object} options - Options de synchronisation
 * @returns {Object} - Résultat de la synchronisation
 */
async function syncSoapApiProducts(supplier, options) {
  // Simulation d'une synchronisation via API SOAP
  try {
    return {
      success: true,
      message: 'Synchronisation via API SOAP effectuée avec succès',
      totalProducts: 120,
      newProducts: 5,
      updatedProducts: 30,
      failedProducts: 1,
      details: {
        wsdl: supplier.apiConfig.endpoint,
        duration: '60s'
      }
    };
  } catch (error) {
    return {
      success: false,
      error: error.message,
      totalProducts: 0,
      newProducts: 0,
      updatedProducts: 0,
      failedProducts: 0,
      details: {
        wsdl: supplier.apiConfig.endpoint
      }
    };
  }
}

/**
 * Synchroniser les produits via FTP
 * @param {Object} supplier - Le fournisseur
 * @param {Object} options - Options de synchronisation
 * @returns {Object} - Résultat de la synchronisation
 */
async function syncFtpProducts(supplier, options) {
  // Simulation d'une synchronisation via FTP
  try {
    return {
      success: true,
      message: 'Synchronisation via FTP effectuée avec succès',
      totalProducts: 200,
      newProducts: 15,
      updatedProducts: 45,
      failedProducts: 3,
      details: {
        host: supplier.apiConfig.endpoint,
        directory: supplier.apiConfig.credentials.directory,
        duration: '90s'
      }
    };
  } catch (error) {
    return {
      success: false,
      error: error.message,
      totalProducts: 0,
      newProducts: 0,
      updatedProducts: 0,
      failedProducts: 0,
      details: {
        host: supplier.apiConfig.endpoint
      }
    };
  }
}

/**
 * Synchroniser les produits via import CSV
 * @param {Object} supplier - Le fournisseur
 * @param {Object} options - Options de synchronisation
 * @returns {Object} - Résultat de la synchronisation
 */
async function syncCsvProducts(supplier, options) {
  // Simulation d'une synchronisation via import CSV
  try {
    return {
      success: true,
      message: 'Synchronisation via import CSV effectuée avec succès',
      totalProducts: 180,
      newProducts: 12,
      updatedProducts: 40,
      failedProducts: 2,
      details: {
        format: 'CSV',
        delimiter: supplier.apiConfig.settings?.delimiter || ',',
        encoding: supplier.apiConfig.settings?.encoding || 'UTF-8',
        duration: '75s'
      }
    };
  } catch (error) {
    return {
      success: false,
      error: error.message,
      totalProducts: 0,
      newProducts: 0,
      updatedProducts: 0,
      failedProducts: 0,
      details: {
        format: 'CSV'
      }
    };
  }
}