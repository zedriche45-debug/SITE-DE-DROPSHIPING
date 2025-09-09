# Architecture du Site de Dropshipping

Ce document décrit l'architecture technique et fonctionnelle du site de dropshipping avec automatisation des commandes et liaison avec les fournisseurs.

## Vue d'ensemble

L'application est structurée selon une architecture modulaire avec séparation claire entre le frontend, le backend, la base de données et les services d'automatisation. Cette approche permet une maintenance facilitée et une évolution indépendante des différents composants.

```
+----------------+      +----------------+      +----------------+
|                |      |                |      |                |
|    Frontend    |<---->|    Backend    |<---->|    Database    |
|    (React)     |      |   (Node.js)    |      |   (MongoDB)    |
|                |      |                |      |                |
+----------------+      +-------+--------+      +----------------+
                                |
                                |
                                v
                        +----------------+      +----------------+
                        |                |      |                |
                        |  Automation   |<---->|  Supplier API  |
                        |   Services    |      |   Connectors   |
                        |                |      |                |
                        +----------------+      +----------------+
```

## Composants principaux

### Frontend (React)

- **Technologies**: React, Material-UI, Redux, React Router
- **Responsabilités**:
  - Interface utilisateur pour les clients et l'administration
  - Gestion de l'état de l'application
  - Routage et navigation
  - Formulaires et validation
  - Affichage des produits et gestion du panier
  - Tableau de bord administrateur

### Backend (Node.js/Express)

- **Technologies**: Node.js, Express, Mongoose
- **Responsabilités**:
  - API RESTful pour le frontend
  - Authentification et autorisation
  - Logique métier
  - Validation des données
  - Gestion des erreurs
  - Journalisation

### Base de données (MongoDB)

- **Technologies**: MongoDB, Mongoose
- **Responsabilités**:
  - Stockage des données
  - Schémas et modèles
  - Indexation et recherche
  - Relations entre les entités

### Services d'automatisation

- **Technologies**: Node.js, node-cron
- **Responsabilités**:
  - Planification des tâches
  - Synchronisation des produits
  - Synchronisation des stocks
  - Traitement automatique des commandes
  - Vérification des statuts de commande

### Connecteurs API fournisseurs

- **Technologies**: Node.js, Axios
- **Responsabilités**:
  - Abstraction des API des fournisseurs
  - Gestion des requêtes et réponses
  - Transformation des données
  - Gestion des erreurs et des retries

## Flux de données

### Synchronisation des produits

1. Le planificateur déclenche une tâche de synchronisation des produits
2. Le connecteur API récupère les produits du fournisseur
3. Les produits sont transformés au format interne
4. Les produits sont créés ou mis à jour dans la base de données
5. Les produits obsolètes sont archivés

```
+----------------+      +----------------+      +----------------+
|                |      |                |      |                |
|   Scheduler    |----->|  Supplier API  |----->|    Database    |
|                |      |   Connector    |      |   (Products)   |
|                |      |                |      |                |
+----------------+      +----------------+      +----------------+
```

### Traitement des commandes

1. Le client passe une commande via le frontend
2. Le backend valide et enregistre la commande
3. Le planificateur détecte la nouvelle commande
4. Les produits sont regroupés par fournisseur
5. Les commandes sont transmises aux fournisseurs via les connecteurs API
6. Les statuts des commandes sont mis à jour

```
+----------------+      +----------------+      +----------------+
|                |      |                |      |                |
|    Frontend    |----->|    Backend     |----->|    Database    |
|    (Order)     |      |   (Validate)   |      |    (Order)     |
|                |      |                |      |                |
+----------------+      +----------------+      +----------------+
                                                       |
                                                       v
+----------------+      +----------------+      +----------------+
|                |      |                |      |                |
|  Supplier API  |<-----|  Automation   |<-----|   Scheduler    |
|   Connector    |      |   Service     |      |                |
|                |      |                |      |                |
+----------------+      +----------------+      +----------------+
```

## Modèles de données

### Produit

```javascript
{
  title: String,
  description: String,
  sku: String,
  supplier: ObjectId,
  supplierProductId: String,
  supplierSku: String,
  price: Number,
  costPrice: Number,
  stock: Number,
  images: [{
    url: String,
    alt: String,
    position: Number
  }],
  variants: [{
    title: String,
    sku: String,
    price: Number,
    costPrice: Number,
    stock: Number,
    options: Map,
    supplierVariantId: String
  }],
  categories: [String],
  tags: [String],
  status: String,
  published: Boolean,
  syncData: {
    lastSynced: Date,
    syncStatus: String,
    syncErrors: [{
      date: Date,
      message: String
    }]
  }
}
```

### Commande

```javascript
{
  orderNumber: String,
  customer: ObjectId,
  items: [{
    product: ObjectId,
    quantity: Number,
    price: Number,
    variant: String,
    supplierProductId: String,
    supplierSku: String
  }],
  shippingAddress: {
    firstName: String,
    lastName: String,
    address1: String,
    address2: String,
    city: String,
    state: String,
    postalCode: String,
    country: String,
    phone: String,
    email: String
  },
  paymentDetails: {
    method: String,
    transactionId: String,
    amount: Number,
    currency: String,
    status: String
  },
  totals: {
    subtotal: Number,
    shipping: Number,
    tax: Number,
    discount: Number,
    total: Number
  },
  status: String,
  supplierOrders: [{
    supplier: ObjectId,
    supplierOrderId: String,
    supplierOrderNumber: String,
    items: [{
      supplierProductId: String,
      supplierSku: String,
      quantity: Number,
      price: Number
    }],
    status: String,
    trackingNumber: String,
    trackingUrl: String,
    shippingMethod: String,
    estimatedDelivery: Date,
    notes: String,
    updatedAt: Date
  }],
  processingHistory: [{
    status: String,
    timestamp: Date,
    note: String
  }]
}
```

### Fournisseur

```javascript
{
  name: String,
  code: String,
  description: String,
  apiUrl: String,
  apiKey: String,
  apiSecret: String,
  active: Boolean,
  settings: {
    autoCreateProducts: Boolean,
    autoUpdatePrices: Boolean,
    marginType: String,
    marginValue: Number,
    minMargin: Number
  },
  syncSettings: {
    interval: Number,
    lastSync: Date,
    syncProducts: Boolean,
    syncStock: Boolean,
    syncPrices: Boolean
  },
  stats: {
    totalProducts: Number,
    totalOrders: Number,
    successfulOrders: Number,
    failedOrders: Number,
    lastOrderDate: Date
  }
}
```

## Sécurité

### Authentification

- JWT (JSON Web Tokens) pour l'authentification des utilisateurs
- Stockage sécurisé des mots de passe avec bcrypt
- Gestion des sessions et des tokens de rafraîchissement

### Autorisation

- Contrôle d'accès basé sur les rôles (RBAC)
- Middleware de vérification des permissions
- Validation des entrées utilisateur

### Sécurité des API

- Stockage sécurisé des clés API des fournisseurs
- Chiffrement des communications avec HTTPS
- Limitation de débit pour prévenir les abus
- Validation des données entrantes et sortantes

## Automatisation

### Tâches planifiées

- Synchronisation des produits (quotidienne ou selon configuration)
- Synchronisation des stocks (toutes les 30 minutes)
- Traitement des commandes (toutes les 5 minutes)
- Vérification des statuts de commande (toutes les 30 minutes)

### Gestion des erreurs

- Tentatives multiples pour les opérations qui échouent
- Journalisation détaillée des erreurs
- Notifications pour les erreurs critiques
- Mécanismes de reprise après échec

## Extensibilité

### Ajout de nouveaux fournisseurs

Pour ajouter un nouveau fournisseur, il suffit de :

1. Créer un nouveau connecteur dans le dossier `supplier-api`
2. Implémenter les méthodes requises (getProducts, getInventory, createOrder, getOrder)
3. Ajouter le fournisseur dans la base de données

### Ajout de nouvelles fonctionnalités

L'architecture modulaire permet d'ajouter facilement de nouvelles fonctionnalités :

- Nouveaux modules frontend
- Nouveaux endpoints API
- Nouveaux services d'automatisation
- Nouveaux modèles de données

## Déploiement

### Environnements

- Développement : configuration locale pour les développeurs
- Test : environnement pour les tests automatisés
- Staging : environnement de pré-production
- Production : environnement de production

### Configuration

La configuration est gérée via des variables d'environnement et des fichiers `.env` :

- `.env.development` : configuration de développement
- `.env.test` : configuration de test
- `.env.production` : configuration de production

## Surveillance et maintenance

### Journalisation

- Journalisation structurée avec niveaux de gravité
- Rotation des fichiers journaux
- Agrégation des journaux pour analyse

### Surveillance

- Métriques de performance
- Alertes sur les erreurs critiques
- Surveillance des tâches planifiées
- Surveillance des API externes

### Sauvegarde

- Sauvegardes régulières de la base de données
- Stratégie de rétention des sauvegardes
- Procédures de restauration

## Conclusion

Cette architecture offre une solution robuste et évolutive pour un site de dropshipping avec automatisation des commandes et liaison avec les fournisseurs. La séparation claire des responsabilités et l'utilisation de technologies modernes permettent une maintenance facilitée et une évolution continue du système.