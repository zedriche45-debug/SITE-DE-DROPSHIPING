/**
 * Utilitaires de formatage pour l'application
 */

/**
 * Formate un montant en devise (EUR par défaut)
 * @param {number} amount - Le montant à formater
 * @param {string} currency - Le code de la devise (par défaut: EUR)
 * @returns {string} Le montant formaté
 */
export const formatCurrency = (amount, currency = 'EUR') => {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(amount);
};

/**
 * Formate une date en format français
 * @param {string|Date} date - La date à formater
 * @param {boolean} includeTime - Inclure l'heure dans le format
 * @returns {string} La date formatée
 */
export const formatDate = (date, includeTime = false) => {
  if (!date) return '';
  
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  
  const options = {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  };
  
  if (includeTime) {
    options.hour = '2-digit';
    options.minute = '2-digit';
  }
  
  return dateObj.toLocaleDateString('fr-FR', options);
};

/**
 * Tronque un texte s'il dépasse une certaine longueur
 * @param {string} text - Le texte à tronquer
 * @param {number} maxLength - La longueur maximale
 * @returns {string} Le texte tronqué
 */
export const truncateText = (text, maxLength = 50) => {
  if (!text || text.length <= maxLength) return text;
  return `${text.substring(0, maxLength)}...`;
};

/**
 * Formate un numéro de commande
 * @param {string} orderNumber - Le numéro de commande
 * @returns {string} Le numéro de commande formaté
 */
export const formatOrderNumber = (orderNumber) => {
  if (!orderNumber) return '';
  
  // Si le numéro de commande est déjà formaté, le retourner tel quel
  if (orderNumber.startsWith('#')) return orderNumber;
  
  return `#${orderNumber}`;
};

/**
 * Formate un pourcentage
 * @param {number} value - La valeur à formater (0.1 pour 10%)
 * @returns {string} Le pourcentage formaté
 */
export const formatPercentage = (value) => {
  return new Intl.NumberFormat('fr-FR', {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  }).format(value);
};