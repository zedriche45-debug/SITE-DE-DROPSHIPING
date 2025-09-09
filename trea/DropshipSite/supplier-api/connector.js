/**
 * Connecteur pour les API des fournisseurs
 * Ce module fournit une interface unifiée pour interagir avec différentes API de fournisseurs
 */

const axios = require('axios');
const logger = require('../backend/utils/logger');

/**
 * Classe de base pour les connecteurs d'API fournisseur
 */
class BaseSupplierConnector {
  constructor(config) {
    this.apiUrl = config.apiUrl;
    this.apiKey = config.apiKey;
    this.apiSecret = config.apiSecret;
    this.name = config.name;
  }

  /**
   * Effectue une requête à l'API du fournisseur
   */
  async request(endpoint, method = 'GET', data = null, params = {}) {
    const url = this.buildUrl(endpoint);
    const headers = this.getHeaders();

    try {
      const response = await axios({
        url,
        method,
        headers,
        data: method !== 'GET' ? data : null,
        params: method === 'GET' ? { ...params } : null
      });

      return response.data;
    } catch (error) {
      logger.error(`Erreur lors de la requête à l'API ${this.name}:`, error.message);
      throw new Error(`Erreur API ${this.name}: ${error.message}`);
    }
  }

  /**
   * Construit l'URL complète pour l'endpoint
   */
  buildUrl(endpoint) {
    const baseUrl = this.apiUrl.endsWith('/') ? this.apiUrl.slice(0, -1) : this.apiUrl;
    const path = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    return `${baseUrl}${path}`;
  }

  /**
   * Récupère les en-têtes pour l'authentification
   */
  getHeaders() {
    return {
      'Authorization': `Bearer ${this.apiKey}`,
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    };
  }

  /**
   * Récupère les produits du fournisseur
   */
  async getProducts(params = {}) {
    throw new Error('Méthode non implémentée');
  }

  /**
   * Récupère les informations de stock
   */
  async getInventory(params = {}) {
    throw new Error('Méthode non implémentée');
  }

  /**
   * Envoie une commande au fournisseur
   */
  async createOrder(orderData) {
    throw new Error('Méthode non implémentée');
  }

  /**
   * Récupère les informations d'une commande
   */
  async getOrder(orderId) {
    throw new Error('Méthode non implémentée');
  }

  /**
   * Vérifie si l'API est accessible
   */
  async checkConnection() {
    try {
      await this.request('');
      return true;
    } catch (error) {
      logger.error(`Échec de connexion à l'API ${this.name}:`, error.message);
      return false;
    }
  }
}

/**
 * Connecteur pour le fournisseur 1
 */
class Supplier1Connector extends BaseSupplierConnector {
  async getProducts(params = {}) {
    const response = await this.request('/products', 'GET', null, params);
    return {
      products: response.products.map(product => ({
        id: product.id,
        title: product.name,
        description: product.description,
        sku: product.sku,
        price: product.price,
        inventory_quantity: product.stock,
        images: product.images.map(img => ({
          src: img.url,
          alt: img.alt
        })),
        categories: product.categories,
        variants: product.variants ? product.variants.map(variant => ({
          id: variant.id,
          title: variant.name,
          sku: variant.sku,
          price: variant.price,
          inventory_quantity: variant.stock,
          options: variant.options
        })) : []
      }))
    };
  }

  async getInventory(params = {}) {
    const response = await this.request('/inventory', 'GET', null, params);
    return {
      inventory: response.items.map(item => ({
        product_id: item.product_id,
        quantity: item.quantity,
        variants: item.variants ? item.variants.map(variant => ({
          variant_id: variant.id,
          quantity: variant.quantity
        })) : []
      }))
    };
  }

  async createOrder(orderData) {
    const formattedData = {
      order: {
        external_id: orderData.external_id,
        shipping_address: orderData.shipping_address,
        line_items: orderData.line_items.map(item => ({
          product_id: item.product_id,
          variant_id: item.variant_id,
          quantity: item.quantity,
          sku: item.sku
        }))
      }
    };

    const response = await this.request('/orders', 'POST', formattedData);
    return {
      success: true,
      order_id: response.order.id,
      order_number: response.order.number,
      tracking_number: response.order.tracking_number,
      tracking_url: response.order.tracking_url,
      shipping_method: response.order.shipping_method,
      estimated_delivery: response.order.estimated_delivery
    };
  }

  async getOrder(orderId) {
    const response = await this.request(`/orders/${orderId}`, 'GET');
    return {
      order: {
        id: response.order.id,
        number: response.order.number,
        status: response.order.status,
        tracking_number: response.order.tracking_number,
        tracking_url: response.order.tracking_url,
        shipping_method: response.order.shipping_method,
        estimated_delivery: response.order.estimated_delivery,
        line_items: response.order.line_items.map(item => ({
          product_id: item.product_id,
          variant_id: item.variant_id,
          quantity: item.quantity,
          sku: item.sku
        }))
      }
    };
  }
}

/**
 * Connecteur pour le fournisseur 2
 */
class Supplier2Connector extends BaseSupplierConnector {
  getHeaders() {
    return {
      'X-API-Key': this.apiKey,
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    };
  }

  async getProducts(params = {}) {
    const response = await this.request('/api/products', 'GET', null, params);
    return {
      products: response.data.map(product => ({
        id: product.product_id,
        title: product.title,
        description: product.description,
        sku: product.sku_code,
        price: product.wholesale_price,
        inventory_quantity: product.available_quantity,
        images: product.images.map(img => ({
          src: img.image_url,
          alt: img.description
        })),
        categories: product.categories.map(cat => cat.name),
        variants: product.variations ? product.variations.map(variant => ({
          id: variant.variation_id,
          title: variant.variation_name,
          sku: variant.sku_code,
          price: variant.wholesale_price,
          inventory_quantity: variant.available_quantity,
          options: Object.fromEntries(variant.attributes.map(attr => [attr.name, attr.value]))
        })) : []
      }))
    };
  }

  async getInventory(params = {}) {
    const response = await this.request('/api/stock', 'GET', null, params);
    return {
      inventory: response.data.map(item => ({
        product_id: item.product_id,
        quantity: item.quantity,
        variants: item.variations ? item.variations.map(variant => ({
          variant_id: variant.variation_id,
          quantity: variant.quantity
        })) : []
      }))
    };
  }

  async createOrder(orderData) {
    const formattedData = {
      external_reference: orderData.external_id,
      shipping_details: {
        first_name: orderData.shipping_address.first_name,
        last_name: orderData.shipping_address.last_name,
        address_line1: orderData.shipping_address.address1,
        address_line2: orderData.shipping_address.address2,
        city: orderData.shipping_address.city,
        state: orderData.shipping_address.state,
        postal_code: orderData.shipping_address.zip,
        country: orderData.shipping_address.country,
        phone: orderData.shipping_address.phone,
        email: orderData.shipping_address.email
      },
      items: orderData.line_items.map(item => ({
        product_id: item.product_id,
        variation_id: item.variant_id,
        quantity: item.quantity,
        sku_code: item.sku
      }))
    };

    const response = await this.request('/api/orders', 'POST', formattedData);
    return {
      success: response.success,
      order_id: response.order_id,
      order_number: response.reference_number,
      tracking_number: response.tracking_number,
      tracking_url: response.tracking_url,
      shipping_method: response.shipping_method,
      estimated_delivery: response.estimated_delivery_date
    };
  }

  async getOrder(orderId) {
    const response = await this.request(`/api/orders/${orderId}`, 'GET');
    return {
      order: {
        id: response.order_id,
        number: response.reference_number,
        status: response.status,
        tracking_number: response.tracking_number,
        tracking_url: response.tracking_url,
        shipping_method: response.shipping_method,
        estimated_delivery: response.estimated_delivery_date,
        line_items: response.items.map(item => ({
          product_id: item.product_id,
          variant_id: item.variation_id,
          quantity: item.quantity,
          sku: item.sku_code
        }))
      }
    };
  }
}

/**
 * Crée un connecteur pour le fournisseur spécifié
 */
function createConnector(supplierConfig) {
  switch (supplierConfig.code) {
    case 'supplier1':
      return new Supplier1Connector(supplierConfig);
    case 'supplier2':
      return new Supplier2Connector(supplierConfig);
    default:
      throw new Error(`Type de fournisseur non pris en charge: ${supplierConfig.code}`);
  }
}

module.exports = {
  createConnector,
  BaseSupplierConnector,
  Supplier1Connector,
  Supplier2Connector
};