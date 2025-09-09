/**
 * Configuration pour les tests automatisés du site de dropshipping
 */

const path = require('path');
const dotenv = require('dotenv');

// Charger les variables d'environnement de test
dotenv.config({ path: path.resolve(__dirname, '../.env.test') });

// Configuration de base de données de test
const dbConfig = {
  uri: process.env.TEST_MONGODB_URI || 'mongodb://localhost:27017/dropship_test',
  options: {
    useNewUrlParser: true,
    useUnifiedTopology: true,
    autoIndex: true
  }
};

// Configuration du serveur de test
const serverConfig = {
  port: process.env.TEST_PORT || 5001,
  host: process.env.TEST_HOST || 'localhost'
};

// Configuration des fournisseurs de test
const suppliersConfig = {
  mockSupplier: {
    name: 'Fournisseur Test',
    code: 'TEST',
    apiUrl: process.env.TEST_SUPPLIER_API_URL || 'http://localhost:8080/api',
    apiKey: process.env.TEST_SUPPLIER_API_KEY || 'test_key',
    apiSecret: process.env.TEST_SUPPLIER_API_SECRET || 'test_secret'
  }
};

// Configuration des données de test
const testData = {
  products: [
    {
      title: 'Produit Test 1',
      description: 'Description du produit test 1',
      sku: 'TEST-001',
      price: 29.99,
      costPrice: 15.00,
      stock: 100
    },
    {
      title: 'Produit Test 2',
      description: 'Description du produit test 2',
      sku: 'TEST-002',
      price: 49.99,
      costPrice: 25.00,
      stock: 50,
      variants: [
        {
          title: 'Rouge',
          sku: 'TEST-002-RED',
          price: 49.99,
          costPrice: 25.00,
          stock: 20
        },
        {
          title: 'Bleu',
          sku: 'TEST-002-BLUE',
          price: 49.99,
          costPrice: 25.00,
          stock: 30
        }
      ]
    }
  ],
  suppliers: [
    {
      name: 'Fournisseur Test 1',
      code: 'TEST1',
      apiUrl: 'http://localhost:8080/api/test1',
      apiKey: 'test_key_1',
      apiSecret: 'test_secret_1',
      active: true
    },
    {
      name: 'Fournisseur Test 2',
      code: 'TEST2',
      apiUrl: 'http://localhost:8080/api/test2',
      apiKey: 'test_key_2',
      apiSecret: 'test_secret_2',
      active: false
    }
  ],
  customers: [
    {
      email: 'test@example.com',
      firstName: 'Jean',
      lastName: 'Test',
      password: 'Password123!'
    }
  ],
  orders: [
    {
      items: [
        {
          quantity: 2,
          productSku: 'TEST-001'
        }
      ],
      shippingAddress: {
        firstName: 'Jean',
        lastName: 'Test',
        address1: '123 Rue de Test',
        city: 'Ville Test',
        postalCode: '75000',
        country: 'France',
        phone: '0123456789'
      },
      paymentDetails: {
        method: 'card',
        transactionId: 'test_transaction_123'
      }
    }
  ]
};

// Configuration des mocks pour les API externes
const mockConfig = {
  supplierApi: {
    port: process.env.MOCK_SUPPLIER_PORT || 8080,
    delay: process.env.MOCK_DELAY ? parseInt(process.env.MOCK_DELAY) : 100,
    failRate: process.env.MOCK_FAIL_RATE ? parseFloat(process.env.MOCK_FAIL_RATE) : 0.1
  },
  paymentGateway: {
    port: process.env.MOCK_PAYMENT_PORT || 8081,
    delay: process.env.MOCK_DELAY ? parseInt(process.env.MOCK_DELAY) : 100,
    failRate: process.env.MOCK_FAIL_RATE ? parseFloat(process.env.MOCK_FAIL_RATE) : 0.05
  }
};

// Configuration des tests d'intégration
const integrationConfig = {
  timeout: process.env.TEST_TIMEOUT ? parseInt(process.env.TEST_TIMEOUT) : 10000,
  retries: process.env.TEST_RETRIES ? parseInt(process.env.TEST_RETRIES) : 3
};

// Configuration des tests de performance
const performanceConfig = {
  concurrentUsers: process.env.PERF_CONCURRENT_USERS ? parseInt(process.env.PERF_CONCURRENT_USERS) : 10,
  duration: process.env.PERF_DURATION ? parseInt(process.env.PERF_DURATION) : 60,
  rampUpTime: process.env.PERF_RAMP_UP ? parseInt(process.env.PERF_RAMP_UP) : 10,
  targetResponseTime: process.env.PERF_TARGET_RESPONSE_TIME ? parseInt(process.env.PERF_TARGET_RESPONSE_TIME) : 200
};

module.exports = {
  db: dbConfig,
  server: serverConfig,
  suppliers: suppliersConfig,
  testData,
  mocks: mockConfig,
  integration: integrationConfig,
  performance: performanceConfig
};