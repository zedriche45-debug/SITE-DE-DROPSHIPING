/**
 * Service de stockage pour gérer les fichiers uploadés
 */

const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const multer = require('multer');
const sharp = require('sharp');
const AWS = require('aws-sdk');
const config = require('../config/config');
const logger = require('../utils/logger');

// Configuration du stockage local avec Multer
const localStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = config.storage.local.uploadsDir;
    
    // Créer le répertoire s'il n'existe pas
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    // Générer un nom de fichier unique
    const uniqueSuffix = `${Date.now()}-${uuidv4()}`;
    const ext = path.extname(file.originalname);
    cb(null, `${file.fieldname}-${uniqueSuffix}${ext}`);
  }
});

// Configuration du stockage S3 avec Multer
const s3Storage = multer.memoryStorage();

// Configuration de S3
let s3;
if (config.storage.provider === 's3') {
  s3 = new AWS.S3({
    accessKeyId: config.storage.s3.accessKeyId,
    secretAccessKey: config.storage.s3.secretAccessKey,
    region: config.storage.s3.region
  });
}

// Filtrer les types de fichiers
const fileFilter = (req, file, cb) => {
  // Accepter uniquement les images
  if (file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    cb(new Error('Type de fichier non supporté. Seules les images sont acceptées.'), false);
  }
};

// Créer le middleware Multer en fonction du fournisseur de stockage
const upload = multer({
  storage: config.storage.provider === 's3' ? s3Storage : localStorage,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5 MB
  },
  fileFilter
});

/**
 * Redimensionne et optimise une image
 * @param {Buffer|string} input - Buffer de l'image ou chemin du fichier
 * @param {Object} options - Options de redimensionnement
 * @returns {Promise<Buffer>} Image redimensionnée
 */
const resizeImage = async (input, options = {}) => {
  try {
    const { width, height, quality = 80, format = 'jpeg' } = options;
    
    let sharpInstance = sharp(input);
    
    // Redimensionner si width ou height est spécifié
    if (width || height) {
      sharpInstance = sharpInstance.resize(width, height, {
        fit: 'inside',
        withoutEnlargement: true
      });
    }
    
    // Convertir au format spécifié
    if (format === 'jpeg') {
      sharpInstance = sharpInstance.jpeg({ quality });
    } else if (format === 'png') {
      sharpInstance = sharpInstance.png({ quality });
    } else if (format === 'webp') {
      sharpInstance = sharpInstance.webp({ quality });
    }
    
    return await sharpInstance.toBuffer();
  } catch (error) {
    logger.error(`Erreur lors du redimensionnement de l'image: ${error.message}`, { error });
    throw error;
  }
};

/**
 * Télécharge un fichier vers S3
 * @param {Buffer} buffer - Contenu du fichier
 * @param {string} key - Clé S3 (chemin du fichier)
 * @param {string} contentType - Type MIME du fichier
 * @returns {Promise<Object>} Résultat du téléchargement
 */
const uploadToS3 = async (buffer, key, contentType) => {
  try {
    if (!s3) {
      throw new Error('AWS S3 n\'est pas configuré');
    }
    
    const params = {
      Bucket: config.storage.s3.bucket,
      Key: key,
      Body: buffer,
      ContentType: contentType,
      ACL: 'public-read'
    };
    
    const result = await s3.upload(params).promise();
    logger.info(`Fichier téléchargé vers S3: ${result.Location}`);
    
    return result;
  } catch (error) {
    logger.error(`Erreur lors du téléchargement vers S3: ${error.message}`, { error });
    throw error;
  }
};

/**
 * Supprime un fichier de S3
 * @param {string} key - Clé S3 (chemin du fichier)
 * @returns {Promise<Object>} Résultat de la suppression
 */
const deleteFromS3 = async (key) => {
  try {
    if (!s3) {
      throw new Error('AWS S3 n\'est pas configuré');
    }
    
    const params = {
      Bucket: config.storage.s3.bucket,
      Key: key
    };
    
    const result = await s3.deleteObject(params).promise();
    logger.info(`Fichier supprimé de S3: ${key}`);
    
    return result;
  } catch (error) {
    logger.error(`Erreur lors de la suppression de S3: ${error.message}`, { error });
    throw error;
  }
};

/**
 * Supprime un fichier local
 * @param {string} filePath - Chemin du fichier
 * @returns {Promise<boolean>} Résultat de la suppression
 */
const deleteLocalFile = async (filePath) => {
  try {
    // Vérifier si le chemin est relatif ou absolu
    const fullPath = path.isAbsolute(filePath) 
      ? filePath 
      : path.join(config.storage.local.uploadsDir, filePath);
    
    // Vérifier si le fichier existe
    if (!fs.existsSync(fullPath)) {
      logger.warn(`Fichier non trouvé: ${fullPath}`);
      return false;
    }
    
    // Supprimer le fichier
    fs.unlinkSync(fullPath);
    logger.info(`Fichier supprimé: ${fullPath}`);
    
    return true;
  } catch (error) {
    logger.error(`Erreur lors de la suppression du fichier: ${error.message}`, { error });
    throw error;
  }
};

/**
 * Traite et stocke une image téléchargée
 * @param {Object} file - Fichier téléchargé (de Multer)
 * @param {Object} options - Options de traitement
 * @returns {Promise<Object>} Informations sur le fichier stocké
 */
const processAndStoreImage = async (file, options = {}) => {
  try {
    const { width, height, quality, format, folder = 'images' } = options;
    
    // Redimensionner et optimiser l'image
    const processedBuffer = await resizeImage(
      config.storage.provider === 's3' ? file.buffer : path.join(file.destination, file.filename),
      { width, height, quality, format }
    );
    
    // Générer un nom de fichier unique
    const uniqueSuffix = `${Date.now()}-${uuidv4()}`;
    const ext = format ? `.${format}` : path.extname(file.originalname);
    const filename = `${folder}/${file.fieldname}-${uniqueSuffix}${ext}`;
    
    let result;
    
    // Stocker l'image selon le fournisseur de stockage
    if (config.storage.provider === 's3') {
      // Télécharger vers S3
      result = await uploadToS3(
        processedBuffer,
        filename,
        `image/${format || 'jpeg'}`
      );
      
      return {
        filename,
        path: result.Location,
        size: processedBuffer.length,
        mimetype: `image/${format || 'jpeg'}`,
        provider: 's3'
      };
    } else {
      // Stocker localement
      const uploadDir = path.join(config.storage.local.uploadsDir, folder);
      
      // Créer le répertoire s'il n'existe pas
      if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
      }
      
      const filePath = path.join(uploadDir, path.basename(filename));
      
      // Écrire le fichier
      fs.writeFileSync(filePath, processedBuffer);
      
      // Si le fichier original est différent du fichier traité, supprimer l'original
      if (config.storage.provider !== 's3' && file.path !== filePath) {
        try {
          fs.unlinkSync(file.path);
        } catch (err) {
          logger.warn(`Impossible de supprimer le fichier original: ${err.message}`);
        }
      }
      
      return {
        filename: path.basename(filename),
        path: `/uploads/${folder}/${path.basename(filename)}`,
        fullPath: filePath,
        size: processedBuffer.length,
        mimetype: `image/${format || 'jpeg'}`,
        provider: 'local'
      };
    }
  } catch (error) {
    logger.error(`Erreur lors du traitement et du stockage de l'image: ${error.message}`, { error });
    throw error;
  }
};

/**
 * Supprime un fichier
 * @param {string} filePath - Chemin ou URL du fichier
 * @returns {Promise<boolean>} Résultat de la suppression
 */
const deleteFile = async (filePath) => {
  try {
    if (!filePath) {
      return false;
    }
    
    // Déterminer le fournisseur de stockage à partir du chemin
    const isS3 = filePath.includes('amazonaws.com') || filePath.startsWith('s3://');
    
    if (isS3 || config.storage.provider === 's3') {
      // Extraire la clé S3 de l'URL
      let key;
      
      if (filePath.startsWith('s3://')) {
        // Format s3://bucket-name/key
        const parts = filePath.substring(5).split('/');
        const bucket = parts[0];
        key = parts.slice(1).join('/');
      } else if (filePath.includes('amazonaws.com')) {
        // Format https://bucket-name.s3.region.amazonaws.com/key
        const url = new URL(filePath);
        key = url.pathname.substring(1); // Supprimer le slash initial
      } else {
        // Considérer le chemin comme une clé directe
        key = filePath;
      }
      
      return await deleteFromS3(key);
    } else {
      // Supprimer un fichier local
      return await deleteLocalFile(filePath);
    }
  } catch (error) {
    logger.error(`Erreur lors de la suppression du fichier: ${error.message}`, { error });
    return false;
  }
};

module.exports = {
  upload,
  resizeImage,
  processAndStoreImage,
  uploadToS3,
  deleteFromS3,
  deleteLocalFile,
  deleteFile
};