/**
 * Middleware de validation des requêtes
 * Utilise les schémas Joi pour valider les données entrantes
 */

/**
 * Middleware qui valide les données de la requête contre un schéma Joi
 * @param {Object} schema - Le schéma Joi à utiliser pour la validation
 * @param {String} source - La source des données à valider (body, query, params)
 * @returns {Function} Middleware Express
 */
const validateRequest = (schema, source = 'body') => {
  return (req, res, next) => {
    if (!schema) {
      return next();
    }

    const dataToValidate = req[source];
    const options = {
      abortEarly: false, // Retourne toutes les erreurs, pas seulement la première
      allowUnknown: true, // Permet des propriétés inconnues qui seront ignorées
      stripUnknown: true // Supprime les propriétés inconnues
    };

    const { error, value } = schema.validate(dataToValidate, options);
    
    if (error) {
      const validationErrors = error.details.map(detail => ({
        field: detail.path.join('.'),
        message: detail.message
      }));

      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Les données fournies sont invalides',
          details: validationErrors
        }
      });
    }

    // Remplace les données validées et nettoyées
    req[source] = value;
    next();
  };
};

/**
 * Middleware qui valide plusieurs sources de données (body, query, params)
 * @param {Object} schemas - Un objet contenant les schémas pour chaque source
 * @returns {Function} Middleware Express
 */
const validateMultiple = (schemas) => {
  return (req, res, next) => {
    if (!schemas || Object.keys(schemas).length === 0) {
      return next();
    }

    const options = {
      abortEarly: false,
      allowUnknown: true,
      stripUnknown: true
    };

    const validationErrors = [];

    // Valider chaque source de données avec son schéma correspondant
    for (const [source, schema] of Object.entries(schemas)) {
      if (schema && req[source]) {
        const { error, value } = schema.validate(req[source], options);
        
        if (error) {
          error.details.forEach(detail => {
            validationErrors.push({
              source,
              field: detail.path.join('.'),
              message: detail.message
            });
          });
        } else {
          // Remplace les données validées et nettoyées
          req[source] = value;
        }
      }
    }

    if (validationErrors.length > 0) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Les données fournies sont invalides',
          details: validationErrors
        }
      });
    }

    next();
  };
};

module.exports = {
  validateRequest,
  validateMultiple
};