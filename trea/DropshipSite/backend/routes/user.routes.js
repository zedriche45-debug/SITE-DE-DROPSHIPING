/**
 * Routes pour la gestion des utilisateurs
 */

const express = require('express');
const router = express.Router();
const userController = require('../controllers/user.controller');
const { authenticate, authorize } = require('../middleware/auth.middleware');

/**
 * @route   GET /api/users
 * @desc    Récupérer tous les utilisateurs avec pagination et filtres
 * @access  Private/Admin
 */
router.get('/', authenticate, authorize(['admin']), userController.getAllUsers);

/**
 * @route   GET /api/users/:id
 * @desc    Récupérer un utilisateur par son ID
 * @access  Private/Admin
 */
router.get('/:id', authenticate, authorize(['admin']), userController.getUserById);

/**
 * @route   POST /api/users
 * @desc    Créer un nouvel utilisateur
 * @access  Private/Admin
 */
router.post('/', authenticate, authorize(['admin']), userController.createUser);

/**
 * @route   PUT /api/users/:id
 * @desc    Mettre à jour un utilisateur
 * @access  Private/Admin
 */
router.put('/:id', authenticate, authorize(['admin']), userController.updateUser);

/**
 * @route   DELETE /api/users/:id
 * @desc    Supprimer un utilisateur
 * @access  Private/Admin
 */
router.delete('/:id', authenticate, authorize(['admin']), userController.deleteUser);

/**
 * @route   PUT /api/users/:id/password
 * @desc    Mettre à jour le mot de passe d'un utilisateur
 * @access  Private/Admin
 */
router.put('/:id/password', authenticate, authorize(['admin']), userController.updateUserPassword);

/**
 * @route   PUT /api/users/:id/status
 * @desc    Mettre à jour le statut d'un utilisateur
 * @access  Private/Admin
 */
router.put('/:id/status', authenticate, authorize(['admin']), userController.updateUserStatus);

/**
 * @route   POST /api/users/:id/addresses
 * @desc    Ajouter une adresse à un utilisateur
 * @access  Private/Admin ou Owner
 */
router.post('/:id/addresses', authenticate, userController.addUserAddress);

/**
 * @route   PUT /api/users/:id/addresses/:addressId
 * @desc    Mettre à jour une adresse d'un utilisateur
 * @access  Private/Admin ou Owner
 */
router.put('/:id/addresses/:addressId', authenticate, userController.updateUserAddress);

/**
 * @route   DELETE /api/users/:id/addresses/:addressId
 * @desc    Supprimer une adresse d'un utilisateur
 * @access  Private/Admin ou Owner
 */
router.delete('/:id/addresses/:addressId', authenticate, userController.deleteUserAddress);

/**
 * @route   GET /api/users/stats
 * @desc    Récupérer les statistiques des utilisateurs
 * @access  Private/Admin
 */
router.get('/stats', authenticate, authorize(['admin']), userController.getUserStats);

module.exports = router;