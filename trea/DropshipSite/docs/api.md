# Documentation de l'API du Site de Dropshipping

Cette documentation décrit les endpoints de l'API RESTful du site de dropshipping, permettant l'intégration avec d'autres systèmes et applications.

## Base URL

```
https://api.votredomaine.com/v1
```

## Authentification

L'API utilise l'authentification JWT (JSON Web Token). Pour accéder aux endpoints protégés, vous devez inclure un token valide dans l'en-tête de vos requêtes.

### Obtenir un token

```
POST /auth/login
```

**Corps de la requête**

```json
{
  "email": "utilisateur@exemple.com",
  "password": "motdepasse"
}
```

**Réponse**

```json
{
  "success": true,
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "5f8d43e1e7179a0017e7b6c1",
    "email": "utilisateur@exemple.com",
    "role": "admin"
  }
}
```

### Utilisation du token

Incluez le token dans l'en-tête `Authorization` de vos requêtes :

```
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

### Rafraîchir un token

```
POST /auth/refresh
```

**Corps de la requête**

```json
{
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Réponse**

```json
{
  "success": true,
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

## Produits

### Obtenir tous les produits

```
GET /products
```

**Paramètres de requête**

| Paramètre | Type   | Description                                  |
|-----------|--------|----------------------------------------------|
| page      | number | Numéro de page (défaut: 1)                   |
| limit     | number | Nombre d'éléments par page (défaut: 20)      |
| sort      | string | Champ de tri (ex: "price", "-createdAt")    |
| category  | string | Filtrer par catégorie                        |
| search    | string | Recherche textuelle                          |
| minPrice  | number | Prix minimum                                 |
| maxPrice  | number | Prix maximum                                 |
| inStock   | boolean| Produits en stock uniquement                 |

**Réponse**

```json
{
  "success": true,
  "data": {
    "products": [
      {
        "_id": "5f8d43e1e7179a0017e7b6c1",
        "title": "Produit Exemple",
        "description": "Description du produit",
        "price": 29.99,
        "stock": 100,
        "images": [
          {
            "url": "https://example.com/image1.jpg",
            "alt": "Image principale",
            "position": 0
          }
        ],
        "categories": ["Catégorie 1", "Catégorie 2"],
        "status": "active",
        "published": true
      }
    ],
    "pagination": {
      "total": 100,
      "page": 1,
      "limit": 20,
      "pages": 5
    }
  }
}
```

### Obtenir un produit par ID

```
GET /products/:id
```

**Réponse**

```json
{
  "success": true,
  "data": {
    "_id": "5f8d43e1e7179a0017e7b6c1",
    "title": "Produit Exemple",
    "description": "Description du produit",
    "sku": "PROD-001",
    "price": 29.99,
    "costPrice": 15.00,
    "stock": 100,
    "images": [
      {
        "url": "https://example.com/image1.jpg",
        "alt": "Image principale",
        "position": 0
      }
    ],
    "variants": [
      {
        "title": "Rouge",
        "sku": "PROD-001-RED",
        "price": 29.99,
        "stock": 50,
        "options": {
          "color": "Rouge",
          "size": "M"
        }
      }
    ],
    "categories": ["Catégorie 1", "Catégorie 2"],
    "tags": ["tag1", "tag2"],
    "status": "active",
    "published": true,
    "createdAt": "2023-01-01T12:00:00.000Z",
    "updatedAt": "2023-01-02T12:00:00.000Z"
  }
}
```

### Créer un produit (Admin)

```
POST /products
```

**Corps de la requête**

```json
{
  "title": "Nouveau Produit",
  "description": "Description du nouveau produit",
  "sku": "PROD-002",
  "price": 39.99,
  "costPrice": 20.00,
  "stock": 50,
  "images": [
    {
      "url": "https://example.com/image1.jpg",
      "alt": "Image principale",
      "position": 0
    }
  ],
  "variants": [
    {
      "title": "Bleu",
      "sku": "PROD-002-BLUE",
      "price": 39.99,
      "stock": 25,
      "options": {
        "color": "Bleu",
        "size": "L"
      }
    }
  ],
  "categories": ["Catégorie 1", "Catégorie 3"],
  "tags": ["tag1", "tag3"],
  "status": "active",
  "published": true
}
```

**Réponse**

```json
{
  "success": true,
  "data": {
    "_id": "5f8d43e1e7179a0017e7b6c2",
    "title": "Nouveau Produit",
    "description": "Description du nouveau produit",
    "sku": "PROD-002",
    "price": 39.99,
    "costPrice": 20.00,
    "stock": 50,
    "images": [
      {
        "url": "https://example.com/image1.jpg",
        "alt": "Image principale",
        "position": 0
      }
    ],
    "variants": [
      {
        "title": "Bleu",
        "sku": "PROD-002-BLUE",
        "price": 39.99,
        "stock": 25,
        "options": {
          "color": "Bleu",
          "size": "L"
        }
      }
    ],
    "categories": ["Catégorie 1", "Catégorie 3"],
    "tags": ["tag1", "tag3"],
    "status": "active",
    "published": true,
    "createdAt": "2023-01-03T12:00:00.000Z",
    "updatedAt": "2023-01-03T12:00:00.000Z"
  }
}
```

### Mettre à jour un produit (Admin)

```
PUT /products/:id
```

**Corps de la requête**

```json
{
  "price": 49.99,
  "stock": 75,
  "status": "featured"
}
```

**Réponse**

```json
{
  "success": true,
  "data": {
    "_id": "5f8d43e1e7179a0017e7b6c2",
    "title": "Nouveau Produit",
    "price": 49.99,
    "stock": 75,
    "status": "featured",
    "updatedAt": "2023-01-04T12:00:00.000Z"
  }
}
```

### Supprimer un produit (Admin)

```
DELETE /products/:id
```

**Réponse**

```json
{
  "success": true,
  "message": "Produit supprimé avec succès"
}
```

## Commandes

### Créer une commande

```
POST /orders
```

**Corps de la requête**

```json
{
  "items": [
    {
      "product": "5f8d43e1e7179a0017e7b6c1",
      "quantity": 2,
      "variant": "PROD-001-RED"
    },
    {
      "product": "5f8d43e1e7179a0017e7b6c2",
      "quantity": 1
    }
  ],
  "shippingAddress": {
    "firstName": "Jean",
    "lastName": "Dupont",
    "address1": "123 Rue Exemple",
    "address2": "Apt 4B",
    "city": "Paris",
    "state": "Île-de-France",
    "postalCode": "75001",
    "country": "France",
    "phone": "+33123456789",
    "email": "jean.dupont@exemple.com"
  },
  "paymentDetails": {
    "method": "card",
    "transactionId": "pi_3NqLOIJHMVq7JbDs1OYvQkJj",
    "amount": 109.97,
    "currency": "EUR",
    "status": "completed"
  }
}
```

**Réponse**

```json
{
  "success": true,
  "data": {
    "_id": "5f8d43e1e7179a0017e7b6c3",
    "orderNumber": "ORD-20230105-001",
    "items": [
      {
        "product": "5f8d43e1e7179a0017e7b6c1",
        "quantity": 2,
        "price": 29.99,
        "variant": "PROD-001-RED",
        "supplierProductId": "SUP1-12345",
        "supplierSku": "SUP1-12345-RED"
      },
      {
        "product": "5f8d43e1e7179a0017e7b6c2",
        "quantity": 1,
        "price": 49.99,
        "supplierProductId": "SUP2-67890",
        "supplierSku": "SUP2-67890"
      }
    ],
    "shippingAddress": {
      "firstName": "Jean",
      "lastName": "Dupont",
      "address1": "123 Rue Exemple",
      "address2": "Apt 4B",
      "city": "Paris",
      "state": "Île-de-France",
      "postalCode": "75001",
      "country": "France",
      "phone": "+33123456789",
      "email": "jean.dupont@exemple.com"
    },
    "paymentDetails": {
      "method": "card",
      "transactionId": "pi_3NqLOIJHMVq7JbDs1OYvQkJj",
      "amount": 109.97,
      "currency": "EUR",
      "status": "completed"
    },
    "totals": {
      "subtotal": 109.97,
      "shipping": 0,
      "tax": 0,
      "discount": 0,
      "total": 109.97
    },
    "status": "pending",
    "createdAt": "2023-01-05T12:00:00.000Z",
    "updatedAt": "2023-01-05T12:00:00.000Z"
  }
}
```

### Obtenir toutes les commandes (Admin)

```
GET /orders
```

**Paramètres de requête**

| Paramètre | Type   | Description                                  |
|-----------|--------|----------------------------------------------|
| page      | number | Numéro de page (défaut: 1)                   |
| limit     | number | Nombre d'éléments par page (défaut: 20)      |
| sort      | string | Champ de tri (ex: "-createdAt")             |
| status    | string | Filtrer par statut                          |
| startDate | string | Date de début (format: YYYY-MM-DD)           |
| endDate   | string | Date de fin (format: YYYY-MM-DD)             |
| search    | string | Recherche par numéro de commande ou client   |

**Réponse**

```json
{
  "success": true,
  "data": {
    "orders": [
      {
        "_id": "5f8d43e1e7179a0017e7b6c3",
        "orderNumber": "ORD-20230105-001",
        "customer": {
          "_id": "5f8d43e1e7179a0017e7b6c0",
          "email": "jean.dupont@exemple.com",
          "firstName": "Jean",
          "lastName": "Dupont"
        },
        "totals": {
          "total": 109.97
        },
        "status": "pending",
        "createdAt": "2023-01-05T12:00:00.000Z"
      }
    ],
    "pagination": {
      "total": 50,
      "page": 1,
      "limit": 20,
      "pages": 3
    }
  }
}
```

### Obtenir une commande par ID

```
GET /orders/:id
```

**Réponse**

```json
{
  "success": true,
  "data": {
    "_id": "5f8d43e1e7179a0017e7b6c3",
    "orderNumber": "ORD-20230105-001",
    "items": [
      {
        "product": {
          "_id": "5f8d43e1e7179a0017e7b6c1",
          "title": "Produit Exemple",
          "sku": "PROD-001",
          "images": [
            {
              "url": "https://example.com/image1.jpg",
              "alt": "Image principale",
              "position": 0
            }
          ]
        },
        "quantity": 2,
        "price": 29.99,
        "variant": "PROD-001-RED",
        "supplierProductId": "SUP1-12345",
        "supplierSku": "SUP1-12345-RED"
      },
      {
        "product": {
          "_id": "5f8d43e1e7179a0017e7b6c2",
          "title": "Nouveau Produit",
          "sku": "PROD-002",
          "images": [
            {
              "url": "https://example.com/image1.jpg",
              "alt": "Image principale",
              "position": 0
            }
          ]
        },
        "quantity": 1,
        "price": 49.99,
        "supplierProductId": "SUP2-67890",
        "supplierSku": "SUP2-67890"
      }
    ],
    "shippingAddress": {
      "firstName": "Jean",
      "lastName": "Dupont",
      "address1": "123 Rue Exemple",
      "address2": "Apt 4B",
      "city": "Paris",
      "state": "Île-de-France",
      "postalCode": "75001",
      "country": "France",
      "phone": "+33123456789",
      "email": "jean.dupont@exemple.com"
    },
    "paymentDetails": {
      "method": "card",
      "transactionId": "pi_3NqLOIJHMVq7JbDs1OYvQkJj",
      "amount": 109.97,
      "currency": "EUR",
      "status": "completed"
    },
    "totals": {
      "subtotal": 109.97,
      "shipping": 0,
      "tax": 0,
      "discount": 0,
      "total": 109.97
    },
    "status": "pending",
    "supplierOrders": [
      {
        "supplier": {
          "_id": "5f8d43e1e7179a0017e7b6c4",
          "name": "Fournisseur 1",
          "code": "SUP1"
        },
        "supplierOrderId": "12345",
        "supplierOrderNumber": "SUP1-12345",
        "status": "confirmed",
        "trackingNumber": null,
        "trackingUrl": null,
        "shippingMethod": null,
        "estimatedDelivery": null,
        "updatedAt": "2023-01-05T12:30:00.000Z"
      },
      {
        "supplier": {
          "_id": "5f8d43e1e7179a0017e7b6c5",
          "name": "Fournisseur 2",
          "code": "SUP2"
        },
        "supplierOrderId": "67890",
        "supplierOrderNumber": "SUP2-67890",
        "status": "confirmed",
        "trackingNumber": null,
        "trackingUrl": null,
        "shippingMethod": null,
        "estimatedDelivery": null,
        "updatedAt": "2023-01-05T12:30:00.000Z"
      }
    ],
    "processingHistory": [
      {
        "status": "pending",
        "timestamp": "2023-01-05T12:00:00.000Z",
        "note": "Commande créée"
      },
      {
        "status": "processing",
        "timestamp": "2023-01-05T12:30:00.000Z",
        "note": "Commandes transmises aux fournisseurs"
      }
    ],
    "createdAt": "2023-01-05T12:00:00.000Z",
    "updatedAt": "2023-01-05T12:30:00.000Z"
  }
}
```

### Mettre à jour le statut d'une commande (Admin)

```
PATCH /orders/:id/status
```

**Corps de la requête**

```json
{
  "status": "processing",
  "note": "Commande en cours de traitement"
}
```

**Réponse**

```json
{
  "success": true,
  "data": {
    "_id": "5f8d43e1e7179a0017e7b6c3",
    "orderNumber": "ORD-20230105-001",
    "status": "processing",
    "processingHistory": [
      {
        "status": "pending",
        "timestamp": "2023-01-05T12:00:00.000Z",
        "note": "Commande créée"
      },
      {
        "status": "processing",
        "timestamp": "2023-01-05T12:30:00.000Z",
        "note": "Commandes transmises aux fournisseurs"
      },
      {
        "status": "processing",
        "timestamp": "2023-01-05T14:00:00.000Z",
        "note": "Commande en cours de traitement"
      }
    ],
    "updatedAt": "2023-01-05T14:00:00.000Z"
  }
}
```

## Fournisseurs (Admin)

### Obtenir tous les fournisseurs

```
GET /suppliers
```

**Paramètres de requête**

| Paramètre | Type   | Description                                  |
|-----------|--------|----------------------------------------------|
| page      | number | Numéro de page (défaut: 1)                   |
| limit     | number | Nombre d'éléments par page (défaut: 20)      |
| sort      | string | Champ de tri (ex: "name", "-createdAt")     |
| active    | boolean| Filtrer par statut actif                     |

**Réponse**

```json
{
  "success": true,
  "data": {
    "suppliers": [
      {
        "_id": "5f8d43e1e7179a0017e7b6c4",
        "name": "Fournisseur 1",
        "code": "SUP1",
        "description": "Description du fournisseur 1",
        "active": true,
        "stats": {
          "totalProducts": 150,
          "totalOrders": 75,
          "successfulOrders": 70,
          "failedOrders": 5
        },
        "syncSettings": {
          "lastSync": "2023-01-05T10:00:00.000Z"
        }
      },
      {
        "_id": "5f8d43e1e7179a0017e7b6c5",
        "name": "Fournisseur 2",
        "code": "SUP2",
        "description": "Description du fournisseur 2",
        "active": true,
        "stats": {
          "totalProducts": 200,
          "totalOrders": 50,
          "successfulOrders": 48,
          "failedOrders": 2
        },
        "syncSettings": {
          "lastSync": "2023-01-05T11:00:00.000Z"
        }
      }
    ],
    "pagination": {
      "total": 5,
      "page": 1,
      "limit": 20,
      "pages": 1
    }
  }
}
```

### Obtenir un fournisseur par ID

```
GET /suppliers/:id
```

**Réponse**

```json
{
  "success": true,
  "data": {
    "_id": "5f8d43e1e7179a0017e7b6c4",
    "name": "Fournisseur 1",
    "code": "SUP1",
    "description": "Description du fournisseur 1",
    "apiUrl": "https://api.fournisseur1.com/v1",
    "active": true,
    "settings": {
      "autoCreateProducts": true,
      "autoUpdatePrices": true,
      "marginType": "percentage",
      "marginValue": 40,
      "minMargin": 5
    },
    "syncSettings": {
      "interval": 86400000,
      "lastSync": "2023-01-05T10:00:00.000Z",
      "syncProducts": true,
      "syncStock": true,
      "syncPrices": true
    },
    "stats": {
      "totalProducts": 150,
      "totalOrders": 75,
      "successfulOrders": 70,
      "failedOrders": 5,
      "lastOrderDate": "2023-01-04T15:30:00.000Z"
    },
    "createdAt": "2022-01-01T12:00:00.000Z",
    "updatedAt": "2023-01-05T10:00:00.000Z"
  }
}
```

### Créer un fournisseur

```
POST /suppliers
```

**Corps de la requête**

```json
{
  "name": "Nouveau Fournisseur",
  "code": "SUP3",
  "description": "Description du nouveau fournisseur",
  "apiUrl": "https://api.nouveaufournisseur.com/v1",
  "apiKey": "api_key_123",
  "apiSecret": "api_secret_456",
  "active": true,
  "settings": {
    "autoCreateProducts": true,
    "autoUpdatePrices": true,
    "marginType": "percentage",
    "marginValue": 35,
    "minMargin": 5
  },
  "syncSettings": {
    "interval": 86400000,
    "syncProducts": true,
    "syncStock": true,
    "syncPrices": true
  }
}
```

**Réponse**

```json
{
  "success": true,
  "data": {
    "_id": "5f8d43e1e7179a0017e7b6c6",
    "name": "Nouveau Fournisseur",
    "code": "SUP3",
    "description": "Description du nouveau fournisseur",
    "apiUrl": "https://api.nouveaufournisseur.com/v1",
    "active": true,
    "settings": {
      "autoCreateProducts": true,
      "autoUpdatePrices": true,
      "marginType": "percentage",
      "marginValue": 35,
      "minMargin": 5
    },
    "syncSettings": {
      "interval": 86400000,
      "lastSync": null,
      "syncProducts": true,
      "syncStock": true,
      "syncPrices": true
    },
    "stats": {
      "totalProducts": 0,
      "totalOrders": 0,
      "successfulOrders": 0,
      "failedOrders": 0,
      "lastOrderDate": null
    },
    "createdAt": "2023-01-06T12:00:00.000Z",
    "updatedAt": "2023-01-06T12:00:00.000Z"
  }
}
```

### Mettre à jour un fournisseur

```
PUT /suppliers/:id
```

**Corps de la requête**

```json
{
  "active": false,
  "settings": {
    "marginValue": 30
  },
  "syncSettings": {
    "syncProducts": false
  }
}
```

**Réponse**

```json
{
  "success": true,
  "data": {
    "_id": "5f8d43e1e7179a0017e7b6c6",
    "name": "Nouveau Fournisseur",
    "active": false,
    "settings": {
      "autoCreateProducts": true,
      "autoUpdatePrices": true,
      "marginType": "percentage",
      "marginValue": 30,
      "minMargin": 5
    },
    "syncSettings": {
      "interval": 86400000,
      "syncProducts": false,
      "syncStock": true,
      "syncPrices": true
    },
    "updatedAt": "2023-01-06T14:00:00.000Z"
  }
}
```

### Déclencher une synchronisation manuelle

```
POST /suppliers/:id/sync
```

**Corps de la requête**

```json
{
  "type": "products"
}
```

**Réponse**

```json
{
  "success": true,
  "message": "Synchronisation des produits démarrée",
  "data": {
    "jobId": "sync_job_123",
    "supplier": "5f8d43e1e7179a0017e7b6c6",
    "type": "products",
    "status": "started",
    "startedAt": "2023-01-06T15:00:00.000Z"
  }
}
```

## Statistiques (Admin)

### Obtenir les statistiques générales

```
GET /stats/overview
```

**Paramètres de requête**

| Paramètre | Type   | Description                                  |
|-----------|--------|----------------------------------------------|
| period    | string | Période (today, week, month, year)           |

**Réponse**

```json
{
  "success": true,
  "data": {
    "orders": {
      "total": 125,
      "pending": 10,
      "processing": 15,
      "shipped": 30,
      "delivered": 65,
      "cancelled": 5
    },
    "revenue": {
      "total": 12500.75,
      "today": 750.25,
      "week": 3500.50,
      "month": 12500.75
    },
    "products": {
      "total": 350,
      "active": 300,
      "outOfStock": 25,
      "lowStock": 50
    },
    "suppliers": {
      "total": 5,
      "active": 4
    },
    "topProducts": [
      {
        "_id": "5f8d43e1e7179a0017e7b6c1",
        "title": "Produit Exemple",
        "sales": 45,
        "revenue": 1349.55
      }
    ],
    "recentOrders": [
      {
        "_id": "5f8d43e1e7179a0017e7b6c3",
        "orderNumber": "ORD-20230105-001",
        "status": "processing",
        "total": 109.97,
        "createdAt": "2023-01-05T12:00:00.000Z"
      }
    ]
  }
}
```

### Obtenir les statistiques des commandes

```
GET /stats/orders
```

**Paramètres de requête**

| Paramètre | Type   | Description                                  |
|-----------|--------|----------------------------------------------|
| period    | string | Période (week, month, year)                  |
| startDate | string | Date de début (format: YYYY-MM-DD)           |
| endDate   | string | Date de fin (format: YYYY-MM-DD)             |

**Réponse**

```json
{
  "success": true,
  "data": {
    "summary": {
      "total": 125,
      "revenue": 12500.75,
      "averageValue": 100.01,
      "conversionRate": 3.5
    },
    "byStatus": {
      "pending": 10,
      "processing": 15,
      "shipped": 30,
      "delivered": 65,
      "cancelled": 5
    },
    "byDay": [
      {
        "date": "2023-01-01",
        "count": 5,
        "revenue": 500.25
      },
      {
        "date": "2023-01-02",
        "count": 7,
        "revenue": 700.50
      }
    ],
    "bySupplier": [
      {
        "_id": "5f8d43e1e7179a0017e7b6c4",
        "name": "Fournisseur 1",
        "count": 75,
        "revenue": 7500.50
      },
      {
        "_id": "5f8d43e1e7179a0017e7b6c5",
        "name": "Fournisseur 2",
        "count": 50,
        "revenue": 5000.25
      }
    ]
  }
}
```

## Gestion des erreurs

En cas d'erreur, l'API renvoie une réponse avec un code d'état HTTP approprié et un corps JSON contenant des informations sur l'erreur.

### Format des erreurs

```json
{
  "success": false,
  "error": {
    "code": "RESOURCE_NOT_FOUND",
    "message": "Le produit avec l'ID 5f8d43e1e7179a0017e7b6c9 n'a pas été trouvé",
    "details": {}
  }
}
```

### Codes d'erreur courants

| Code HTTP | Code d'erreur            | Description                                  |
|-----------|--------------------------|----------------------------------------------|
| 400       | INVALID_REQUEST          | Requête invalide                             |
| 401       | UNAUTHORIZED             | Non authentifié                              |
| 403       | FORBIDDEN                | Non autorisé                                 |
| 404       | RESOURCE_NOT_FOUND       | Ressource non trouvée                        |
| 409       | CONFLICT                 | Conflit avec l'état actuel                   |
| 422       | VALIDATION_ERROR         | Erreur de validation                         |
| 429       | TOO_MANY_REQUESTS        | Trop de requêtes                             |
| 500       | INTERNAL_SERVER_ERROR    | Erreur interne du serveur                    |

## Limites de débit

L'API impose des limites de débit pour éviter les abus. Les limites sont les suivantes :

- API publique : 100 requêtes par minute par IP
- API authentifiée : 1000 requêtes par minute par utilisateur

Lorsque vous dépassez ces limites, l'API renvoie une réponse avec le code d'état HTTP 429 (Too Many Requests) et un en-tête `Retry-After` indiquant le nombre de secondes à attendre avant de réessayer.

## Versionnement

L'API est versionnée via le chemin de l'URL. La version actuelle est `v1`. Les versions précédentes de l'API resteront disponibles pendant une période de transition après la sortie d'une nouvelle version.

## Support

Pour toute question ou problème concernant l'API, veuillez contacter notre équipe de support à l'adresse api-support@votredomaine.com.