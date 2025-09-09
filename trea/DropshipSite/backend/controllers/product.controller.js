/**
 * Contrôleur pour la gestion des produits
 */

const Product = require('../models/product.model');
const Supplier = require('../models/supplier.model');
const logger = require('../utils/logger');
const mongoose = require('mongoose');
const slugify = require('slugify');
const { uploadImage, deleteImage } = require('../services/storage.service');

/**
 * Récupérer tous les produits avec pagination et filtres
 */
exports.getAllProducts = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;
    
    // Construire les filtres
    const filter = {};
    
    // Filtre par statut
    if (req.query.status && ['active', 'draft', 'archived'].includes(req.query.status)) {
      filter.status = req.query.status;
    }
    
    // Filtre par catégorie
    if (req.query.category) {
      filter.categories = req.query.category;
    }
    
    // Filtre par fournisseur
    if (req.query.supplier) {
      filter.supplier = req.query.supplier;
    }
    
    // Filtre par stock
    if (req.query.inStock === 'true') {
      filter.stock = { $gt: 0 };
    } else if (req.query.inStock === 'false') {
      filter.stock = 0;
    }
    
    // Filtre par prix
    if (req.query.minPrice || req.query.maxPrice) {
      filter.price = {};
      if (req.query.minPrice) filter.price.$gte = parseFloat(req.query.minPrice);
      if (req.query.maxPrice) filter.price.$lte = parseFloat(req.query.maxPrice);
    }
    
    // Recherche textuelle
    if (req.query.search) {
      filter.$text = { $search: req.query.search };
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
    const products = await Product.find(filter)
      .populate('supplier', 'name code')
      .sort(sort)
      .skip(skip)
      .limit(limit);
    
    // Compter le nombre total de produits pour la pagination
    const total = await Product.countDocuments(filter);
    
    res.status(200).json({
      success: true,
      count: products.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      data: products
    });
  } catch (error) {
    logger.error(`Erreur lors de la récupération des produits: ${error.message}`, { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la récupération des produits',
      error: error.message
    });
  }
};

/**
 * Récupérer un produit par son ID
 */
exports.getProductById = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id)
      .populate('supplier', 'name code website');
    
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Produit non trouvé'
      });
    }
    
    // Incrémenter le compteur de vues
    if (req.query.track === 'true') {
      product.stats.views += 1;
      await product.save();
    }
    
    res.status(200).json({
      success: true,
      data: product
    });
  } catch (error) {
    logger.error(`Erreur lors de la récupération du produit: ${error.message}`, { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la récupération du produit',
      error: error.message
    });
  }
};

/**
 * Récupérer un produit par son SKU
 */
exports.getProductBySku = async (req, res) => {
  try {
    const product = await Product.findOne({ sku: req.params.sku })
      .populate('supplier', 'name code website');
    
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Produit non trouvé'
      });
    }
    
    res.status(200).json({
      success: true,
      data: product
    });
  } catch (error) {
    logger.error(`Erreur lors de la récupération du produit par SKU: ${error.message}`, { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la récupération du produit',
      error: error.message
    });
  }
};

/**
 * Créer un nouveau produit
 */
exports.createProduct = async (req, res) => {
  try {
    const productData = req.body;
    
    // Vérifier si le fournisseur existe
    const supplier = await Supplier.findById(productData.supplier);
    if (!supplier) {
      return res.status(400).json({
        success: false,
        message: 'Fournisseur non trouvé'
      });
    }
    
    // Générer un SKU unique si non fourni
    if (!productData.sku) {
      const date = new Date();
      const randomPart = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
      productData.sku = `PRD-${date.getFullYear()}${(date.getMonth() + 1).toString().padStart(2, '0')}-${randomPart}`;
    }
    
    // Créer le produit
    const product = new Product(productData);
    
    // Traiter les images si fournies
    if (req.files && req.files.length > 0) {
      const imagePromises = req.files.map(async (file, index) => {
        const imageUrl = await uploadImage(file, `products/${product._id}`);
        return {
          url: imageUrl,
          alt: productData.title,
          position: index
        };
      });
      
      product.images = await Promise.all(imagePromises);
      
      // Définir l'image principale
      if (product.images.length > 0) {
        product.images[0].position = 0;
      }
    }
    
    await product.save();
    
    // Mettre à jour les statistiques du fournisseur
    supplier.stats.totalProducts += 1;
    await supplier.save();
    
    logger.info(`Nouveau produit créé: ${product.title}`, { productId: product._id });
    
    res.status(201).json({
      success: true,
      message: 'Produit créé avec succès',
      data: product
    });
  } catch (error) {
    logger.error(`Erreur lors de la création du produit: ${error.message}`, { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la création du produit',
      error: error.message
    });
  }
};

/**
 * Mettre à jour un produit
 */
exports.updateProduct = async (req, res) => {
  try {
    const productId = req.params.id;
    const updateData = req.body;
    
    // Vérifier si le produit existe
    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Produit non trouvé'
      });
    }
    
    // Traiter les nouvelles images si fournies
    if (req.files && req.files.length > 0) {
      const newImages = [];
      
      // Télécharger les nouvelles images
      for (const file of req.files) {
        const imageUrl = await uploadImage(file, `products/${productId}`);
        newImages.push({
          url: imageUrl,
          alt: updateData.title || product.title,
          position: product.images.length + newImages.length
        });
      }
      
      // Ajouter les nouvelles images à la liste existante
      updateData.images = [...(product.images || []), ...newImages];
    }
    
    // Supprimer des images si demandé
    if (updateData.imagesToDelete && updateData.imagesToDelete.length > 0) {
      // Filtrer les images à conserver
      const remainingImages = (updateData.images || product.images).filter(image => {
        return !updateData.imagesToDelete.includes(image.url);
      });
      
      // Supprimer les images du stockage
      for (const imageUrl of updateData.imagesToDelete) {
        await deleteImage(imageUrl);
      }
      
      // Mettre à jour la liste d'images
      updateData.images = remainingImages;
      
      // Réorganiser les positions
      updateData.images.forEach((image, index) => {
        image.position = index;
      });
      
      // Supprimer la propriété imagesToDelete pour ne pas l'enregistrer
      delete updateData.imagesToDelete;
    }
    
    // Mettre à jour le produit
    const updatedProduct = await Product.findByIdAndUpdate(
      productId,
      { $set: updateData },
      { new: true, runValidators: true }
    );
    
    logger.info(`Produit mis à jour: ${updatedProduct.title}`, { productId });
    
    res.status(200).json({
      success: true,
      message: 'Produit mis à jour avec succès',
      data: updatedProduct
    });
  } catch (error) {
    logger.error(`Erreur lors de la mise à jour du produit: ${error.message}`, { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la mise à jour du produit',
      error: error.message
    });
  }
};

/**
 * Supprimer un produit
 */
exports.deleteProduct = async (req, res) => {
  try {
    const productId = req.params.id;
    
    // Vérifier si le produit existe
    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Produit non trouvé'
      });
    }
    
    // Supprimer les images associées
    if (product.images && product.images.length > 0) {
      for (const image of product.images) {
        await deleteImage(image.url);
      }
    }
    
    // Supprimer le produit
    await Product.findByIdAndDelete(productId);
    
    // Mettre à jour les statistiques du fournisseur
    const supplier = await Supplier.findById(product.supplier);
    if (supplier) {
      supplier.stats.totalProducts = Math.max(0, supplier.stats.totalProducts - 1);
      await supplier.save();
    }
    
    logger.info(`Produit supprimé: ${product.title}`, { productId });
    
    res.status(200).json({
      success: true,
      message: 'Produit supprimé avec succès'
    });
  } catch (error) {
    logger.error(`Erreur lors de la suppression du produit: ${error.message}`, { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la suppression du produit',
      error: error.message
    });
  }
};

/**
 * Mettre à jour le stock d'un produit
 */
exports.updateProductStock = async (req, res) => {
  try {
    const { id } = req.params;
    const { stock, operation } = req.body;
    
    if (stock === undefined) {
      return res.status(400).json({
        success: false,
        message: 'La quantité de stock est requise'
      });
    }
    
    const product = await Product.findById(id);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Produit non trouvé'
      });
    }
    
    // Mettre à jour le stock selon l'opération
    let newStock;
    if (operation === 'set') {
      newStock = Math.max(0, parseInt(stock));
      product.stock = newStock;
    } else if (operation === 'increase') {
      newStock = product.stock + parseInt(stock);
      product.stock = newStock;
    } else { // decrease par défaut
      newStock = Math.max(0, product.stock - parseInt(stock));
      product.stock = newStock;
    }
    
    await product.save();
    
    logger.info(`Stock du produit mis à jour: ${product.title}, nouveau stock: ${product.stock}`, { productId: id });
    
    res.status(200).json({
      success: true,
      message: 'Stock mis à jour avec succès',
      data: {
        productId: id,
        stock: product.stock
      }
    });
  } catch (error) {
    logger.error(`Erreur lors de la mise à jour du stock: ${error.message}`, { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la mise à jour du stock',
      error: error.message
    });
  }
};

/**
 * Importer des produits en masse
 */
exports.bulkImportProducts = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  
  try {
    const { products, supplierId, overwriteExisting } = req.body;
    
    if (!Array.isArray(products) || products.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Aucun produit à importer'
      });
    }
    
    // Vérifier si le fournisseur existe
    const supplier = await Supplier.findById(supplierId);
    if (!supplier) {
      return res.status(400).json({
        success: false,
        message: 'Fournisseur non trouvé'
      });
    }
    
    const results = {
      total: products.length,
      created: 0,
      updated: 0,
      failed: 0,
      errors: []
    };
    
    for (const productData of products) {
      try {
        // Vérifier si le produit existe déjà par SKU
        let existingProduct = null;
        if (productData.sku) {
          existingProduct = await Product.findOne({ sku: productData.sku });
        }
        
        // Si le produit existe et qu'on ne veut pas l'écraser, passer au suivant
        if (existingProduct && !overwriteExisting) {
          results.failed++;
          results.errors.push({
            sku: productData.sku,
            message: 'Produit existant, écrasement non autorisé'
          });
          continue;
        }
        
        // Ajouter le fournisseur au produit
        productData.supplier = supplierId;
        
        // Générer un SKU si non fourni
        if (!productData.sku) {
          const date = new Date();
          const randomPart = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
          productData.sku = `PRD-${date.getFullYear()}${(date.getMonth() + 1).toString().padStart(2, '0')}-${randomPart}`;
        }
        
        if (existingProduct) {
          // Mettre à jour le produit existant
          await Product.updateOne({ _id: existingProduct._id }, { $set: productData });
          results.updated++;
        } else {
          // Créer un nouveau produit
          await Product.create(productData);
          results.created++;
        }
      } catch (error) {
        results.failed++;
        results.errors.push({
          sku: productData.sku,
          message: error.message
        });
      }
    }
    
    // Mettre à jour les statistiques du fournisseur
    supplier.stats.totalProducts += results.created;
    await supplier.save();
    
    await session.commitTransaction();
    session.endSession();
    
    logger.info(`Import en masse de produits terminé: ${results.created} créés, ${results.updated} mis à jour, ${results.failed} échoués`, { supplierId });
    
    res.status(200).json({
      success: true,
      message: 'Import de produits terminé',
      data: results
    });
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    
    logger.error(`Erreur lors de l'import en masse de produits: ${error.message}`, { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors de l\'import en masse de produits',
      error: error.message
    });
  }
};

/**
 * Synchroniser les produits avec un fournisseur
 */
exports.syncProductsWithSupplier = async (req, res) => {
  try {
    const { supplierId } = req.params;
    
    // Vérifier si le fournisseur existe
    const supplier = await Supplier.findById(supplierId);
    if (!supplier) {
      return res.status(404).json({
        success: false,
        message: 'Fournisseur non trouvé'
      });
    }
    
    // Cette fonction serait implémentée dans un service dédié
    // qui se connecterait à l'API du fournisseur pour synchroniser les produits
    // Pour cet exemple, nous simulons une synchronisation réussie
    
    // Mettre à jour la date de dernière synchronisation
    supplier.syncSettings.lastSync = new Date();
    await supplier.save();
    
    logger.info(`Synchronisation des produits avec le fournisseur: ${supplier.name}`, { supplierId });
    
    res.status(200).json({
      success: true,
      message: 'Synchronisation des produits démarrée avec succès',
      data: {
        supplierId,
        lastSync: supplier.syncSettings.lastSync
      }
    });
  } catch (error) {
    logger.error(`Erreur lors de la synchronisation des produits: ${error.message}`, { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la synchronisation des produits',
      error: error.message
    });
  }
};