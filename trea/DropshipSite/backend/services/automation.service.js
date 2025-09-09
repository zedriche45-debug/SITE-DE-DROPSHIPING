/**
 * Service d'automatisation pour la gestion des fournisseurs et des commandes
 */

const cron = require('node-cron');
const config = require('../config');
const supplierService = require('./supplier.service');
const orderService = require('./order.service');
const logger = require('../utils/logger');

// Tâches planifiées
let tasks = {};

/**
 * Démarre tous les services d'automatisation
 */
function startAllServices() {
  startOrderProcessing();
  startStockSynchronization();
  startPriceUpdates();
  startSupplierSpecificTasks();
  
  logger.info('Tous les services d'automatisation ont été démarrés');
}

/**
 * Arrête tous les services d'automatisation
 */
function stopAllServices() {
  Object.values(tasks).forEach(task => {
    if (task && typeof task.stop === 'function') {
      task.stop();
    }
  });
  
  tasks = {};
  logger.info('Tous les services d'automatisation ont été arrêtés');
}

/**
 * Démarre le traitement automatique des commandes
 */
function startOrderProcessing() {
  // Convertir l'intervalle en expression cron (toutes les 5 minutes par défaut)
  const interval = Math.floor(config.automation.orderProcessingInterval / 60000) || 5;
  const cronExpression = `*/${interval} * * * *`;
  
  tasks.orderProcessing = cron.schedule(cronExpression, async () => {
    logger.info('Démarrage du traitement automatique des commandes');
    
    try {
      // Récupérer les commandes en attente
      const pendingOrders = await orderService.getPendingOrders();
      logger.info(`${pendingOrders.length} commandes en attente trouvées`);
      
      // Traiter chaque commande
      for (const order of pendingOrders) {
        try {
          // Identifier le fournisseur pour cette commande
          const supplier = await supplierService.getSupplierForProduct(order.items[0].productId);
          
          if (!supplier) {
            logger.error(`Aucun fournisseur trouvé pour la commande ${order._id}`);
            continue;
          }
          
          // Transmettre la commande au fournisseur
          const result = await supplierService.sendOrderToSupplier(order, supplier);
          
          if (result.success) {
            // Mettre à jour le statut de la commande
            await orderService.updateOrderStatus(order._id, 'processing', {
              supplierOrderId: result.supplierOrderId,
              supplierTrackingId: result.supplierTrackingId
            });
            
            logger.info(`Commande ${order._id} transmise avec succès au fournisseur ${supplier.name}`);
          } else {
            logger.error(`Échec de transmission de la commande ${order._id}: ${result.error}`);
            
            // Incrémenter le compteur d'échecs
            const failCount = (order.processingFailCount || 0) + 1;
            
            if (failCount >= config.automation.retryAttempts) {
              await orderService.updateOrderStatus(order._id, 'error', {
                processingFailCount: failCount,
                lastError: result.error
              });
              logger.error(`Commande ${order._id} marquée en erreur après ${failCount} tentatives`);
            } else {
              await orderService.updateOrder(order._id, {
                processingFailCount: failCount,
                lastError: result.error
              });
            }
          }
        } catch (err) {
          logger.error(`Erreur lors du traitement de la commande ${order._id}:`, err);
        }
      }
    } catch (err) {
      logger.error('Erreur lors du traitement automatique des commandes:', err);
    }
  });
  
  logger.info(`Traitement automatique des commandes programmé: ${cronExpression}`);
}

/**
 * Démarre la synchronisation automatique des stocks
 */
function startStockSynchronization() {
  // Convertir l'intervalle en expression cron (toutes les heures par défaut)
  const interval = Math.floor(config.automation.stockSyncInterval / 3600000) || 1;
  const cronExpression = `0 */${interval} * * *`;
  
  tasks.stockSync = cron.schedule(cronExpression, async () => {
    logger.info('Démarrage de la synchronisation des stocks');
    
    try {
      // Récupérer tous les fournisseurs actifs
      const suppliers = await supplierService.getActiveSuppliers();
      
      // Synchroniser les stocks pour chaque fournisseur
      for (const supplier of suppliers) {
        try {
          const result = await supplierService.synchronizeStock(supplier._id);
          logger.info(`Synchronisation des stocks pour ${supplier.name}: ${result.updated} produits mis à jour`);
        } catch (err) {
          logger.error(`Erreur lors de la synchronisation des stocks pour ${supplier.name}:`, err);
        }
      }
    } catch (err) {
      logger.error('Erreur lors de la synchronisation des stocks:', err);
    }
  });
  
  logger.info(`Synchronisation des stocks programmée: ${cronExpression}`);
}

/**
 * Démarre la mise à jour automatique des prix
 */
function startPriceUpdates() {
  // Convertir l'intervalle en expression cron (tous les jours par défaut)
  const interval = Math.floor(config.automation.priceUpdateInterval / 86400000) || 1;
  const cronExpression = `0 0 */${interval} * *`;
  
  tasks.priceUpdate = cron.schedule(cronExpression, async () => {
    logger.info('Démarrage de la mise à jour des prix');
    
    try {
      // Mettre à jour les prix en fonction des règles définies
      const result = await supplierService.updateAllPrices();
      logger.info(`Mise à jour des prix terminée: ${result.updated} produits mis à jour`);
    } catch (err) {
      logger.error('Erreur lors de la mise à jour des prix:', err);
    }
  });
  
  logger.info(`Mise à jour des prix programmée: ${cronExpression}`);
}

/**
 * Démarre les tâches spécifiques à chaque fournisseur
 */
function startSupplierSpecificTasks() {
  // Pour chaque fournisseur configuré
  Object.entries(config.suppliers).forEach(([key, supplier]) => {
    // Créer une tâche de synchronisation spécifique au fournisseur
    const interval = Math.floor(supplier.syncInterval / 60000) || 60; // Par défaut toutes les heures
    const cronExpression = `*/${interval} * * * *`;
    
    tasks[`supplier_${key}`] = cron.schedule(cronExpression, async () => {
      logger.info(`Démarrage de la synchronisation pour le fournisseur ${supplier.name}`);
      
      try {
        // Synchroniser les produits
        const productsResult = await supplierService.synchronizeProducts(key);
        logger.info(`Synchronisation des produits pour ${supplier.name}: ${productsResult.added} ajoutés, ${productsResult.updated} mis à jour, ${productsResult.removed} supprimés`);
        
        // Vérifier les commandes en cours
        const ordersResult = await supplierService.checkPendingOrders(key);
        logger.info(`Vérification des commandes pour ${supplier.name}: ${ordersResult.updated} commandes mises à jour`);
      } catch (err) {
        logger.error(`Erreur lors de la synchronisation pour le fournisseur ${supplier.name}:`, err);
      }
    });
    
    logger.info(`Synchronisation pour le fournisseur ${supplier.name} programmée: ${cronExpression}`);
  });
}

module.exports = {
  startAllServices,
  stopAllServices,
  startOrderProcessing,
  startStockSynchronization,
  startPriceUpdates,
  startSupplierSpecificTasks
};