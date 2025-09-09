/**
 * Service pour gérer les interactions avec les fournisseurs
 */

const axios = require('axios');
const Supplier = require('../models/supplier.model');
const Product = require('../models/product.model');
const Order = require('../models/order.model');
const logger = require('../utils/logger');
const config = require('../config');

/**
 * Récupère tous les fournisseurs actifs
 */
async function getActiveSuppliers() {
  return await Supplier.find({ active: true });
}

/**
 * Récupère un fournisseur par son ID
 */
async function getSupplierById(id) {
  return await Supplier.findById(id);
}

/**
 * Récupère un fournisseur par son code
 */
async function getSupplierByCode(code) {
  return await Supplier.findOne({ code });
}

/**
 * Trouve le fournisseur pour un produit donné
 */
async function getSupplierForProduct(productId) {
  const product = await Product.findById(productId).populate('supplier');
  return product ? product.supplier : null;
}

/**
 * Synchronise les produits avec un fournisseur spécifique
 */
async function synchronizeProducts(supplierCode) {
  const supplier = await getSupplierByCode(supplierCode);
  
  if (!supplier) {
    throw new Error(`Fournisseur non trouvé: ${supplierCode}`);
  }
  
  if (!supplier.active) {
    logger.warn(`Tentative de synchronisation avec un fournisseur inactif: ${supplier.name}`);
    return { added: 0, updated: 0, removed: 0 };
  }
  
  try {
    // Construire l'URL de l'API
    const apiUrl = supplier.getFullApiUrl(supplier.endpoints.products);
    
    // Appeler l'API du fournisseur
    const response = await axios.get(apiUrl, {
      headers: {
        'Authorization': `Bearer ${supplier.apiKey}`,
        'Content-Type': 'application/json'
      }
    });
    
    if (!response.data || !Array.isArray(response.data.products)) {
      throw new Error(`Format de réponse invalide de l'API du fournisseur ${supplier.name}`);
    }
    
    const supplierProducts = response.data.products;
    const stats = { added: 0, updated: 0, removed: 0 };
    
    // Récupérer tous les produits existants de ce fournisseur
    const existingProducts = await Product.find({ supplier: supplier._id });
    const existingProductMap = new Map();
    existingProducts.forEach(product => {
      existingProductMap.set(product.supplierProductId, product);
    });
    
    // Traiter chaque produit du fournisseur
    for (const supplierProduct of supplierProducts) {
      try {
        if (!supplierProduct.id || !supplierProduct.title) {
          logger.warn(`Produit invalide reçu du fournisseur ${supplier.name}:`, supplierProduct);
          continue;
        }
        
        const existingProduct = existingProductMap.get(supplierProduct.id);
        
        if (existingProduct) {
          // Mettre à jour le produit existant
          existingProduct.title = supplierProduct.title;
          existingProduct.description = supplierProduct.description || existingProduct.description;
          existingProduct.costPrice = supplierProduct.price;
          existingProduct.price = supplier.calculateSellingPrice(supplierProduct.price);
          existingProduct.stock = supplierProduct.inventory_quantity || 0;
          existingProduct.categories = supplierProduct.categories || existingProduct.categories;
          
          // Mettre à jour les images si elles existent
          if (supplierProduct.images && Array.isArray(supplierProduct.images)) {
            existingProduct.images = supplierProduct.images.map((img, index) => ({
              url: img.src || img.url,
              alt: img.alt || `${supplierProduct.title} - Image ${index + 1}`,
              position: index
            }));
          }
          
          // Mettre à jour les variantes si elles existent
          if (supplierProduct.variants && Array.isArray(supplierProduct.variants)) {
            existingProduct.variants = supplierProduct.variants.map(variant => ({
              title: variant.title,
              sku: variant.sku,
              price: supplier.calculateSellingPrice(variant.price),
              costPrice: variant.price,
              stock: variant.inventory_quantity || 0,
              options: new Map(Object.entries(variant.options || {})),
              supplierVariantId: variant.id
            }));
          }
          
          // Mettre à jour les données de synchronisation
          existingProduct.syncData.lastSynced = new Date();
          existingProduct.syncData.syncStatus = 'synced';
          
          await existingProduct.save();
          stats.updated++;
          
          // Supprimer de la map pour suivre les produits à supprimer
          existingProductMap.delete(supplierProduct.id);
        } else if (supplier.settings.autoCreateProducts) {
          // Créer un nouveau produit
          const newProduct = new Product({
            title: supplierProduct.title,
            description: supplierProduct.description || 'Description non disponible',
            sku: `${supplier.code}-${supplierProduct.sku || supplierProduct.id}`,
            supplier: supplier._id,
            supplierProductId: supplierProduct.id,
            supplierSku: supplierProduct.sku || supplierProduct.id,
            categories: supplierProduct.categories || [],
            tags: supplierProduct.tags || [],
            price: supplier.calculateSellingPrice(supplierProduct.price),
            costPrice: supplierProduct.price,
            stock: supplierProduct.inventory_quantity || 0,
            status: 'draft', // Par défaut en brouillon jusqu'à validation
            published: false,
            syncData: {
              lastSynced: new Date(),
              syncStatus: 'synced'
            }
          });
          
          // Ajouter les images si elles existent
          if (supplierProduct.images && Array.isArray(supplierProduct.images)) {
            newProduct.images = supplierProduct.images.map((img, index) => ({
              url: img.src || img.url,
              alt: img.alt || `${supplierProduct.title} - Image ${index + 1}`,
              position: index
            }));
          }
          
          // Ajouter les variantes si elles existent
          if (supplierProduct.variants && Array.isArray(supplierProduct.variants)) {
            newProduct.variants = supplierProduct.variants.map(variant => ({
              title: variant.title,
              sku: variant.sku,
              price: supplier.calculateSellingPrice(variant.price),
              costPrice: variant.price,
              stock: variant.inventory_quantity || 0,
              options: new Map(Object.entries(variant.options || {})),
              supplierVariantId: variant.id
            }));
          }
          
          await newProduct.save();
          stats.added++;
        }
      } catch (err) {
        logger.error(`Erreur lors du traitement du produit ${supplierProduct.id} du fournisseur ${supplier.name}:`, err);
      }
    }
    
    // Gérer les produits qui n'existent plus chez le fournisseur
    if (existingProductMap.size > 0) {
      for (const [supplierProductId, product] of existingProductMap.entries()) {
        // Option 1: Supprimer le produit
        // await Product.deleteOne({ _id: product._id });
        
        // Option 2: Marquer comme archivé et mettre le stock à 0
        product.status = 'archived';
        product.stock = 0;
        product.published = false;
        product.syncData.syncStatus = 'error';
        product.syncData.syncErrors.push({
          date: new Date(),
          message: 'Produit non disponible chez le fournisseur'
        });
        
        await product.save();
        stats.removed++;
      }
    }
    
    // Mettre à jour les statistiques du fournisseur
    supplier.syncSettings.lastSync = new Date();
    supplier.stats.totalProducts = await Product.countDocuments({ supplier: supplier._id, status: { $ne: 'archived' } });
    await supplier.save();
    
    return stats;
  } catch (err) {
    logger.error(`Erreur lors de la synchronisation des produits avec le fournisseur ${supplier.name}:`, err);
    throw err;
  }
}

/**
 * Synchronise les stocks avec un fournisseur spécifique
 */
async function synchronizeStock(supplierId) {
  const supplier = await getSupplierById(supplierId);
  
  if (!supplier) {
    throw new Error(`Fournisseur non trouvé: ${supplierId}`);
  }
  
  if (!supplier.active) {
    logger.warn(`Tentative de synchronisation des stocks avec un fournisseur inactif: ${supplier.name}`);
    return { updated: 0 };
  }
  
  try {
    // Construire l'URL de l'API
    const apiUrl = supplier.getFullApiUrl(supplier.endpoints.stock);
    
    // Appeler l'API du fournisseur
    const response = await axios.get(apiUrl, {
      headers: {
        'Authorization': `Bearer ${supplier.apiKey}`,
        'Content-Type': 'application/json'
      }
    });
    
    if (!response.data || !Array.isArray(response.data.inventory)) {
      throw new Error(`Format de réponse invalide de l'API du fournisseur ${supplier.name}`);
    }
    
    const inventoryItems = response.data.inventory;
    let updatedCount = 0;
    
    // Mettre à jour le stock de chaque produit
    for (const item of inventoryItems) {
      try {
        if (!item.product_id) {
          continue;
        }
        
        const product = await Product.findOne({ 
          supplier: supplier._id,
          supplierProductId: item.product_id
        });
        
        if (product) {
          const oldStock = product.stock;
          product.stock = item.quantity || 0;
          
          // Mettre à jour les variantes si elles existent
          if (item.variants && Array.isArray(item.variants) && product.variants) {
            for (const variantStock of item.variants) {
              const variantIndex = product.variants.findIndex(v => 
                v.supplierVariantId === variantStock.variant_id
              );
              
              if (variantIndex !== -1) {
                product.variants[variantIndex].stock = variantStock.quantity || 0;
              }
            }
          }
          
          // Mettre à jour les données de synchronisation
          product.syncData.lastSynced = new Date();
          product.syncData.syncStatus = 'synced';
          
          await product.save();
          
          if (oldStock !== product.stock) {
            updatedCount++;
          }
        }
      } catch (err) {
        logger.error(`Erreur lors de la mise à jour du stock pour le produit ${item.product_id}:`, err);
      }
    }
    
    // Mettre à jour les statistiques du fournisseur
    supplier.syncSettings.lastSync = new Date();
    await supplier.save();
    
    return { updated: updatedCount };
  } catch (err) {
    logger.error(`Erreur lors de la synchronisation des stocks avec le fournisseur ${supplier.name}:`, err);
    throw err;
  }
}

/**
 * Met à jour les prix de tous les produits en fonction des règles définies
 */
async function updateAllPrices() {
  try {
    const suppliers = await getActiveSuppliers();
    let updatedCount = 0;
    
    for (const supplier of suppliers) {
      if (!supplier.settings.autoUpdatePrices) {
        continue;
      }
      
      const products = await Product.find({ 
        supplier: supplier._id,
        status: { $ne: 'archived' }
      });
      
      for (const product of products) {
        const oldPrice = product.price;
        const newPrice = supplier.calculateSellingPrice(product.costPrice);
        
        if (oldPrice !== newPrice) {
          product.price = newPrice;
          
          // Mettre à jour les prix des variantes
          if (product.variants && product.variants.length > 0) {
            for (let i = 0; i < product.variants.length; i++) {
              product.variants[i].price = supplier.calculateSellingPrice(product.variants[i].costPrice);
            }
          }
          
          await product.save();
          updatedCount++;
        }
      }
    }
    
    return { updated: updatedCount };
  } catch (err) {
    logger.error('Erreur lors de la mise à jour des prix:', err);
    throw err;
  }
}

/**
 * Envoie une commande à un fournisseur
 */
async function sendOrderToSupplier(order, supplier) {
  try {
    if (!order || !supplier) {
      throw new Error('Commande ou fournisseur non spécifié');
    }
    
    // Construire l'URL de l'API
    const apiUrl = supplier.getFullApiUrl(supplier.endpoints.orders);
    
    // Préparer les données de la commande pour le fournisseur
    const orderItems = order.items
      .filter(item => {
        // Vérifier si l'item appartient à ce fournisseur
        return item.product && item.product.supplier && 
               item.product.supplier.toString() === supplier._id.toString();
      })
      .map(item => ({
        product_id: item.supplierProductId,
        variant_id: item.variant || null,
        quantity: item.quantity,
        sku: item.supplierSku
      }));
    
    if (orderItems.length === 0) {
      return { success: false, error: 'Aucun produit de ce fournisseur dans la commande' };
    }
    
    // Données à envoyer au fournisseur
    const orderData = {
      order: {
        external_id: order.orderNumber,
        shipping_address: {
          first_name: order.shippingAddress.firstName,
          last_name: order.shippingAddress.lastName,
          address1: order.shippingAddress.address1,
          address2: order.shippingAddress.address2 || '',
          city: order.shippingAddress.city,
          state: order.shippingAddress.state,
          zip: order.shippingAddress.postalCode,
          country: order.shippingAddress.country,
          phone: order.shippingAddress.phone || '',
          email: order.shippingAddress.email
        },
        line_items: orderItems
      }
    };
    
    // Envoyer la commande au fournisseur
    const response = await axios.post(apiUrl, orderData, {
      headers: {
        'Authorization': `Bearer ${supplier.apiKey}`,
        'Content-Type': 'application/json'
      }
    });
    
    if (!response.data || !response.data.success) {
      throw new Error(`Réponse invalide du fournisseur: ${JSON.stringify(response.data)}`);
    }
    
    // Mettre à jour les statistiques du fournisseur
    supplier.stats.totalOrders += 1;
    supplier.stats.successfulOrders += 1;
    supplier.stats.lastOrderDate = new Date();
    await supplier.save();
    
    // Créer ou mettre à jour l'entrée de commande fournisseur
    const supplierOrderIndex = order.supplierOrders.findIndex(so => 
      so.supplier.toString() === supplier._id.toString()
    );
    
    const supplierOrderData = {
      supplier: supplier._id,
      supplierOrderId: response.data.order_id,
      supplierOrderNumber: response.data.order_number || response.data.order_id,
      items: orderItems.map(item => ({
        supplierProductId: item.product_id,
        supplierSku: item.sku,
        quantity: item.quantity,
        price: 0 // À remplir si disponible dans la réponse
      })),
      status: 'confirmed',
      trackingNumber: response.data.tracking_number || null,
      trackingUrl: response.data.tracking_url || null,
      shippingMethod: response.data.shipping_method || null,
      estimatedDelivery: response.data.estimated_delivery ? new Date(response.data.estimated_delivery) : null,
      notes: 'Commande transmise automatiquement',
      updatedAt: new Date()
    };
    
    if (supplierOrderIndex === -1) {
      order.supplierOrders.push(supplierOrderData);
    } else {
      order.supplierOrders[supplierOrderIndex] = supplierOrderData;
    }
    
    await order.save();
    
    return { 
      success: true, 
      supplierOrderId: response.data.order_id,
      supplierOrderNumber: response.data.order_number,
      supplierTrackingId: response.data.tracking_number
    };
  } catch (err) {
    logger.error(`Erreur lors de l'envoi de la commande ${order.orderNumber} au fournisseur ${supplier.name}:`, err);
    
    // Mettre à jour les statistiques du fournisseur
    supplier.stats.totalOrders += 1;
    supplier.stats.failedOrders += 1;
    await supplier.save();
    
    return { success: false, error: err.message };
  }
}

/**
 * Vérifie les commandes en cours auprès d'un fournisseur
 */
async function checkPendingOrders(supplierCode) {
  const supplier = await getSupplierByCode(supplierCode);
  
  if (!supplier) {
    throw new Error(`Fournisseur non trouvé: ${supplierCode}`);
  }
  
  try {
    // Trouver toutes les commandes avec des commandes fournisseur en cours
    const orders = await Order.find({
      'supplierOrders.supplier': supplier._id,
      'supplierOrders.status': { $in: ['confirmed', 'processing'] }
    });
    
    let updatedCount = 0;
    
    for (const order of orders) {
      const supplierOrderIndex = order.supplierOrders.findIndex(so => 
        so.supplier.toString() === supplier._id.toString() &&
        ['confirmed', 'processing'].includes(so.status)
      );
      
      if (supplierOrderIndex === -1) continue;
      
      const supplierOrder = order.supplierOrders[supplierOrderIndex];
      
      // Construire l'URL de l'API
      const apiUrl = supplier.getFullApiUrl(`${supplier.endpoints.orders}/${supplierOrder.supplierOrderId}`);
      
      // Vérifier le statut de la commande auprès du fournisseur
      const response = await axios.get(apiUrl, {
        headers: {
          'Authorization': `Bearer ${supplier.apiKey}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (!response.data || !response.data.order) {
        logger.warn(`Réponse invalide lors de la vérification de la commande ${supplierOrder.supplierOrderId} auprès du fournisseur ${supplier.name}`);
        continue;
      }
      
      const supplierOrderData = response.data.order;
      let statusChanged = false;
      
      // Mettre à jour le statut de la commande fournisseur
      if (supplierOrderData.status) {
        const oldStatus = supplierOrder.status;
        let newStatus = oldStatus;
        
        // Mapper le statut du fournisseur à notre statut interne
        switch (supplierOrderData.status.toLowerCase()) {
          case 'processing':
          case 'in_progress':
            newStatus = 'processing';
            break;
          case 'shipped':
          case 'in_transit':
            newStatus = 'shipped';
            break;
          case 'delivered':
          case 'completed':
            newStatus = 'delivered';
            break;
          case 'cancelled':
            newStatus = 'cancelled';
            break;
          case 'on_hold':
          case 'pending':
            newStatus = 'confirmed';
            break;
        }
        
        if (newStatus !== oldStatus) {
          order.supplierOrders[supplierOrderIndex].status = newStatus;
          statusChanged = true;
        }
      }
      
      // Mettre à jour les informations de suivi
      if (supplierOrderData.tracking_number && supplierOrderData.tracking_number !== supplierOrder.trackingNumber) {
        order.supplierOrders[supplierOrderIndex].trackingNumber = supplierOrderData.tracking_number;
        order.supplierOrders[supplierOrderIndex].trackingUrl = supplierOrderData.tracking_url || null;
        statusChanged = true;
      }
      
      // Mettre à jour la date de livraison estimée
      if (supplierOrderData.estimated_delivery) {
        order.supplierOrders[supplierOrderIndex].estimatedDelivery = new Date(supplierOrderData.estimated_delivery);
        statusChanged = true;
      }
      
      // Mettre à jour la méthode d'expédition
      if (supplierOrderData.shipping_method && supplierOrderData.shipping_method !== supplierOrder.shippingMethod) {
        order.supplierOrders[supplierOrderIndex].shippingMethod = supplierOrderData.shipping_method;
        statusChanged = true;
      }
      
      if (statusChanged) {
        order.supplierOrders[supplierOrderIndex].updatedAt = new Date();
        
        // Mettre à jour le statut global de la commande si nécessaire
        updateOrderStatusBasedOnSupplierOrders(order);
        
        await order.save();
        updatedCount++;
      }
    }
    
    return { updated: updatedCount };
  } catch (err) {
    logger.error(`Erreur lors de la vérification des commandes en cours auprès du fournisseur ${supplier.name}:`, err);
    throw err;
  }
}

/**
 * Met à jour le statut global d'une commande en fonction des statuts des commandes fournisseurs
 */
function updateOrderStatusBasedOnSupplierOrders(order) {
  if (!order.supplierOrders || order.supplierOrders.length === 0) {
    return;
  }
  
  // Compter les différents statuts
  const statusCounts = {
    confirmed: 0,
    processing: 0,
    shipped: 0,
    delivered: 0,
    cancelled: 0,
    error: 0
  };
  
  order.supplierOrders.forEach(so => {
    if (statusCounts[so.status] !== undefined) {
      statusCounts[so.status]++;
    }
  });
  
  const totalOrders = order.supplierOrders.length;
  
  // Déterminer le nouveau statut global
  let newStatus = order.status;
  
  if (statusCounts.error > 0) {
    newStatus = 'error';
  } else if (statusCounts.cancelled === totalOrders) {
    newStatus = 'cancelled';
  } else if (statusCounts.delivered === totalOrders) {
    newStatus = 'delivered';
  } else if (statusCounts.shipped > 0) {
    newStatus = 'shipped';
  } else if (statusCounts.processing > 0) {
    newStatus = 'processing';
  }
  
  // Mettre à jour le statut global si nécessaire
  if (newStatus !== order.status) {
    order.status = newStatus;
    
    // Ajouter une entrée à l'historique
    order.processingHistory.push({
      status: newStatus,
      timestamp: new Date(),
      note: `Statut mis à jour automatiquement en fonction des commandes fournisseurs`
    });
  }
}

module.exports = {
  getActiveSuppliers,
  getSupplierById,
  getSupplierByCode,
  getSupplierForProduct,
  synchronizeProducts,
  synchronizeStock,
  updateAllPrices,
  sendOrderToSupplier,
  checkPendingOrders
};