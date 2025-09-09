/**
 * Planificateur de tâches pour l'automatisation des processus de dropshipping
 */

const cron = require('node-cron');
const { createConnector } = require('../supplier-api/connector');
const logger = require('../backend/utils/logger');
const mongoose = require('mongoose');
const config = require('../backend/config');

// Modèles
let Supplier, Product, Order;

// Tâches planifiées
const tasks = {};

/**
 * Initialise le planificateur
 */
async function initialize() {
  try {
    // Connexion à la base de données
    await mongoose.connect(config.database.uri, config.database.options);
    logger.info('Connexion à la base de données établie pour le planificateur');
    
    // Charger les modèles
    Supplier = require('../backend/models/supplier.model');
    Product = require('../backend/models/product.model');
    Order = require('../backend/models/order.model');
    
    // Démarrer les tâches planifiées
    startAllTasks();
    
    return true;
  } catch (err) {
    logger.error('Erreur lors de l\'initialisation du planificateur:', err);
    return false;
  }
}

/**
 * Démarre toutes les tâches planifiées
 */
function startAllTasks() {
  startProductSyncTasks();
  startStockSyncTasks();
  startOrderProcessingTasks();
  startOrderStatusCheckTasks();
  
  logger.info('Toutes les tâches planifiées ont été démarrées');
}

/**
 * Arrête toutes les tâches planifiées
 */
function stopAllTasks() {
  Object.values(tasks).forEach(task => {
    if (task && typeof task.stop === 'function') {
      task.stop();
    }
  });
  
  logger.info('Toutes les tâches planifiées ont été arrêtées');
}

/**
 * Démarre les tâches de synchronisation des produits
 */
async function startProductSyncTasks() {
  try {
    // Récupérer tous les fournisseurs actifs
    const suppliers = await Supplier.find({ active: true });
    
    suppliers.forEach(supplier => {
      // Calculer l'intervalle en minutes
      const interval = Math.floor(supplier.syncSettings.interval / 60000) || 60;
      const cronExpression = `*/${interval} * * * *`;
      
      tasks[`product_sync_${supplier._id}`] = cron.schedule(cronExpression, async () => {
        logger.info(`Démarrage de la synchronisation des produits pour ${supplier.name}`);
        
        try {
          const connector = createConnector({
            code: supplier.code,
            name: supplier.name,
            apiUrl: supplier.apiUrl,
            apiKey: supplier.apiKey,
            apiSecret: supplier.apiSecret
          });
          
          // Récupérer les produits du fournisseur
          const response = await connector.getProducts();
          
          if (!response || !response.products) {
            throw new Error(`Format de réponse invalide de l'API du fournisseur ${supplier.name}`);
          }
          
          const supplierProducts = response.products;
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
              // Marquer comme archivé et mettre le stock à 0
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
          
          logger.info(`Synchronisation des produits pour ${supplier.name} terminée: ${stats.added} ajoutés, ${stats.updated} mis à jour, ${stats.removed} supprimés`);
        } catch (err) {
          logger.error(`Erreur lors de la synchronisation des produits pour ${supplier.name}:`, err);
        }
      });
      
      logger.info(`Tâche de synchronisation des produits programmée pour ${supplier.name}: ${cronExpression}`);
    });
  } catch (err) {
    logger.error('Erreur lors de la configuration des tâches de synchronisation des produits:', err);
  }
}

/**
 * Démarre les tâches de synchronisation des stocks
 */
async function startStockSyncTasks() {
  try {
    // Récupérer tous les fournisseurs actifs
    const suppliers = await Supplier.find({ active: true });
    
    suppliers.forEach(supplier => {
      // Calculer l'intervalle en minutes (par défaut toutes les 30 minutes)
      const interval = Math.floor(supplier.syncSettings.interval / 120000) || 30;
      const cronExpression = `*/${interval} * * * *`;
      
      tasks[`stock_sync_${supplier._id}`] = cron.schedule(cronExpression, async () => {
        logger.info(`Démarrage de la synchronisation des stocks pour ${supplier.name}`);
        
        try {
          const connector = createConnector({
            code: supplier.code,
            name: supplier.name,
            apiUrl: supplier.apiUrl,
            apiKey: supplier.apiKey,
            apiSecret: supplier.apiSecret
          });
          
          // Récupérer les stocks du fournisseur
          const response = await connector.getInventory();
          
          if (!response || !response.inventory) {
            throw new Error(`Format de réponse invalide de l'API du fournisseur ${supplier.name}`);
          }
          
          const inventoryItems = response.inventory;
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
          
          logger.info(`Synchronisation des stocks pour ${supplier.name} terminée: ${updatedCount} produits mis à jour`);
        } catch (err) {
          logger.error(`Erreur lors de la synchronisation des stocks pour ${supplier.name}:`, err);
        }
      });
      
      logger.info(`Tâche de synchronisation des stocks programmée pour ${supplier.name}: ${cronExpression}`);
    });
  } catch (err) {
    logger.error('Erreur lors de la configuration des tâches de synchronisation des stocks:', err);
  }
}

/**
 * Démarre les tâches de traitement des commandes
 */
function startOrderProcessingTasks() {
  // Traitement des commandes toutes les 5 minutes
  const cronExpression = '*/5 * * * *';
  
  tasks.orderProcessing = cron.schedule(cronExpression, async () => {
    logger.info('Démarrage du traitement automatique des commandes');
    
    try {
      // Récupérer les commandes en attente
      const pendingOrders = await Order.find({ status: 'pending' })
        .populate('items.product')
        .sort({ createdAt: 1 });
      
      logger.info(`${pendingOrders.length} commandes en attente trouvées`);
      
      // Traiter chaque commande
      for (const order of pendingOrders) {
        try {
          // Regrouper les produits par fournisseur
          const supplierItems = {};
          
          for (const item of order.items) {
            if (!item.product || !item.product.supplier) {
              logger.warn(`Produit manquant ou sans fournisseur dans la commande ${order._id}`);
              continue;
            }
            
            const supplierId = item.product.supplier.toString();
            
            if (!supplierItems[supplierId]) {
              supplierItems[supplierId] = [];
            }
            
            supplierItems[supplierId].push(item);
          }
          
          // Traiter chaque fournisseur
          for (const [supplierId, items] of Object.entries(supplierItems)) {
            const supplier = await Supplier.findById(supplierId);
            
            if (!supplier) {
              logger.error(`Fournisseur ${supplierId} non trouvé pour la commande ${order._id}`);
              continue;
            }
            
            // Créer le connecteur pour ce fournisseur
            const connector = createConnector({
              code: supplier.code,
              name: supplier.name,
              apiUrl: supplier.apiUrl,
              apiKey: supplier.apiKey,
              apiSecret: supplier.apiSecret
            });
            
            // Préparer les données de la commande pour le fournisseur
            const orderData = {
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
              line_items: items.map(item => ({
                product_id: item.supplierProductId,
                variant_id: item.variant || null,
                quantity: item.quantity,
                sku: item.supplierSku
              }))
            };
            
            // Envoyer la commande au fournisseur
            const result = await connector.createOrder(orderData);
            
            if (result.success) {
              // Créer ou mettre à jour l'entrée de commande fournisseur
              const supplierOrderIndex = order.supplierOrders.findIndex(so => 
                so.supplier.toString() === supplier._id.toString()
              );
              
              const supplierOrderData = {
                supplier: supplier._id,
                supplierOrderId: result.order_id,
                supplierOrderNumber: result.order_number || result.order_id,
                items: orderData.line_items.map(item => ({
                  supplierProductId: item.product_id,
                  supplierSku: item.sku,
                  quantity: item.quantity,
                  price: 0 // À remplir si disponible dans la réponse
                })),
                status: 'confirmed',
                trackingNumber: result.tracking_number || null,
                trackingUrl: result.tracking_url || null,
                shippingMethod: result.shipping_method || null,
                estimatedDelivery: result.estimated_delivery ? new Date(result.estimated_delivery) : null,
                notes: 'Commande transmise automatiquement',
                updatedAt: new Date()
              };
              
              if (supplierOrderIndex === -1) {
                order.supplierOrders.push(supplierOrderData);
              } else {
                order.supplierOrders[supplierOrderIndex] = supplierOrderData;
              }
              
              // Mettre à jour les statistiques du fournisseur
              supplier.stats.totalOrders += 1;
              supplier.stats.successfulOrders += 1;
              supplier.stats.lastOrderDate = new Date();
              await supplier.save();
              
              logger.info(`Commande ${order._id} transmise avec succès au fournisseur ${supplier.name}`);
            } else {
              logger.error(`Échec de transmission de la commande ${order._id} au fournisseur ${supplier.name}: ${result.error}`);
              
              // Incrémenter le compteur d'échecs
              const failCount = (order.processingFailCount || 0) + 1;
              order.processingFailCount = failCount;
              order.lastError = result.error;
              
              // Mettre à jour les statistiques du fournisseur
              supplier.stats.totalOrders += 1;
              supplier.stats.failedOrders += 1;
              await supplier.save();
              
              if (failCount >= config.automation.retryAttempts) {
                // Ajouter une entrée à l'historique
                order.processingHistory.push({
                  status: 'error',
                  timestamp: new Date(),
                  note: `Échec de transmission au fournisseur ${supplier.name} après ${failCount} tentatives: ${result.error}`
                });
              }
            }
          }
          
          // Mettre à jour le statut global de la commande
          updateOrderStatusBasedOnSupplierOrders(order);
          
          await order.save();
        } catch (err) {
          logger.error(`Erreur lors du traitement de la commande ${order._id}:`, err);
        }
      }
    } catch (err) {
      logger.error('Erreur lors du traitement automatique des commandes:', err);
    }
  });
  
  logger.info(`Tâche de traitement des commandes programmée: ${cronExpression}`);
}

/**
 * Démarre les tâches de vérification du statut des commandes
 */
function startOrderStatusCheckTasks() {
  // Vérification des statuts de commande toutes les 30 minutes
  const cronExpression = '*/30 * * * *';
  
  tasks.orderStatusCheck = cron.schedule(cronExpression, async () => {
    logger.info('Démarrage de la vérification des statuts de commande');
    
    try {
      // Récupérer tous les fournisseurs actifs
      const suppliers = await Supplier.find({ active: true });
      
      for (const supplier of suppliers) {
        try {
          // Créer le connecteur pour ce fournisseur
          const connector = createConnector({
            code: supplier.code,
            name: supplier.name,
            apiUrl: supplier.apiUrl,
            apiKey: supplier.apiKey,
            apiSecret: supplier.apiSecret
          });
          
          // Trouver toutes les commandes avec des commandes fournisseur en cours
          const orders = await Order.find({
            'supplierOrders.supplier': supplier._id,
            'supplierOrders.status': { $in: ['confirmed', 'processing'] }
          });
          
          logger.info(`${orders.length} commandes en cours trouvées pour le fournisseur ${supplier.name}`);
          
          for (const order of orders) {
            const supplierOrderIndex = order.supplierOrders.findIndex(so => 
              so.supplier.toString() === supplier._id.toString() &&
              ['confirmed', 'processing'].includes(so.status)
            );
            
            if (supplierOrderIndex === -1) continue;
            
            const supplierOrder = order.supplierOrders[supplierOrderIndex];
            
            try {
              // Vérifier le statut de la commande auprès du fournisseur
              const result = await connector.getOrder(supplierOrder.supplierOrderId);
              
              if (!result || !result.order) {
                logger.warn(`Réponse invalide lors de la vérification de la commande ${supplierOrder.supplierOrderId} auprès du fournisseur ${supplier.name}`);
                continue;
              }
              
              const supplierOrderData = result.order;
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
                  
                  // Ajouter une entrée à l'historique
                  order.processingHistory.push({
                    status: newStatus,
                    timestamp: new Date(),
                    note: `Statut de la commande fournisseur ${supplier.name} mis à jour: ${oldStatus} -> ${newStatus}`
                  });
                }
              }
              
              // Mettre à jour les informations de suivi
              if (supplierOrderData.tracking_number && supplierOrderData.tracking_number !== supplierOrder.trackingNumber) {
                order.supplierOrders[supplierOrderIndex].trackingNumber = supplierOrderData.tracking_number;
                order.supplierOrders[supplierOrderIndex].trackingUrl = supplierOrderData.tracking_url || null;
                statusChanged = true;
                
                // Ajouter une entrée à l'historique
                order.processingHistory.push({
                  status: order.supplierOrders[supplierOrderIndex].status,
                  timestamp: new Date(),
                  note: `Numéro de suivi reçu du fournisseur ${supplier.name}: ${supplierOrderData.tracking_number}`
                });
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
                
                // Mettre à jour le statut global de la commande
                updateOrderStatusBasedOnSupplierOrders(order);
                
                await order.save();
                logger.info(`Statut de la commande ${order._id} mis à jour pour le fournisseur ${supplier.name}`);
              }
            } catch (err) {
              logger.error(`Erreur lors de la vérification de la commande ${supplierOrder.supplierOrderId} auprès du fournisseur ${supplier.name}:`, err);
            }
          }
        } catch (err) {
          logger.error(`Erreur lors de la vérification des commandes pour le fournisseur ${supplier.name}:`, err);
        }
      }
    } catch (err) {
      logger.error('Erreur lors de la vérification des statuts de commande:', err);
    }
  });
  
  logger.info(`Tâche de vérification des statuts de commande programmée: ${cronExpression}`);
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
  }
}

module.exports = {
  initialize,
  startAllTasks,
  stopAllTasks
};