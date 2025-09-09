/**
 * Service d'envoi d'emails pour l'application de dropshipping
 * Utilise Nodemailer pour l'envoi des emails
 */

const nodemailer = require('nodemailer');
const fs = require('fs');
const path = require('path');
const handlebars = require('handlebars');
const logger = require('../utils/logger');

// Configuration du transporteur d'emails
let transporter;

// Initialisation du transporteur en fonction de l'environnement
const initTransporter = () => {
  if (process.env.NODE_ENV === 'production') {
    // Configuration pour l'environnement de production
    transporter = nodemailer.createTransport({
      host: process.env.EMAIL_HOST,
      port: process.env.EMAIL_PORT,
      secure: process.env.EMAIL_SECURE === 'true',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASSWORD
      }
    });
  } else {
    // Configuration pour l'environnement de développement (utilise Ethereal)
    nodemailer.createTestAccount().then(testAccount => {
      transporter = nodemailer.createTransport({
        host: 'smtp.ethereal.email',
        port: 587,
        secure: false,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass
        }
      });
      logger.info('Compte de test Ethereal créé pour les emails:', testAccount.user);
    }).catch(err => {
      logger.error('Erreur lors de la création du compte de test Ethereal:', err);
    });
  }
};

// Charger un template d'email
const loadTemplate = (templateName) => {
  const templatePath = path.join(__dirname, '../templates/emails', `${templateName}.html`);
  try {
    const template = fs.readFileSync(templatePath, 'utf8');
    return handlebars.compile(template);
  } catch (error) {
    logger.error(`Erreur lors du chargement du template ${templateName}:`, error);
    // Template de secours en cas d'erreur
    return handlebars.compile('{{content}}');
  }
};

// Envoyer un email
const sendEmail = async (options) => {
  if (!transporter) {
    initTransporter();
  }

  try {
    // Configuration de base de l'email
    const mailOptions = {
      from: `"${process.env.EMAIL_FROM_NAME || 'Dropshipping App'}" <${process.env.EMAIL_FROM || 'noreply@dropshipping-app.com'}>`,
      to: options.to,
      subject: options.subject,
      html: options.html
    };

    // Ajouter les pièces jointes si présentes
    if (options.attachments) {
      mailOptions.attachments = options.attachments;
    }

    // Envoyer l'email
    const info = await transporter.sendMail(mailOptions);

    // Afficher l'URL de prévisualisation en développement
    if (process.env.NODE_ENV !== 'production') {
      logger.info('URL de prévisualisation:', nodemailer.getTestMessageUrl(info));
    }

    return info;
  } catch (error) {
    logger.error('Erreur lors de l\'envoi de l\'email:', error);
    throw error;
  }
};

// Email de bienvenue
const sendWelcomeEmail = async (user) => {
  try {
    const template = loadTemplate('welcome');
    const html = template({
      firstName: user.firstName,
      appName: process.env.APP_NAME || 'Dropshipping App',
      loginUrl: `${process.env.FRONTEND_URL}/login`,
      year: new Date().getFullYear()
    });

    await sendEmail({
      to: user.email,
      subject: 'Bienvenue sur notre plateforme de dropshipping',
      html
    });

    logger.info(`Email de bienvenue envoyé à ${user.email}`);
  } catch (error) {
    logger.error(`Erreur lors de l'envoi de l'email de bienvenue à ${user.email}:`, error);
  }
};

// Email de réinitialisation de mot de passe
const sendPasswordResetEmail = async (user, resetUrl) => {
  try {
    const template = loadTemplate('password-reset');
    const html = template({
      firstName: user.firstName,
      resetUrl,
      expiryTime: '1 heure',
      appName: process.env.APP_NAME || 'Dropshipping App',
      year: new Date().getFullYear()
    });

    await sendEmail({
      to: user.email,
      subject: 'Réinitialisation de votre mot de passe',
      html
    });

    logger.info(`Email de réinitialisation de mot de passe envoyé à ${user.email}`);
  } catch (error) {
    logger.error(`Erreur lors de l'envoi de l'email de réinitialisation à ${user.email}:`, error);
  }
};

// Email de confirmation de changement de mot de passe
const sendPasswordChangedEmail = async (user) => {
  try {
    const template = loadTemplate('password-changed');
    const html = template({
      firstName: user.firstName,
      appName: process.env.APP_NAME || 'Dropshipping App',
      supportEmail: process.env.SUPPORT_EMAIL || 'support@dropshipping-app.com',
      year: new Date().getFullYear()
    });

    await sendEmail({
      to: user.email,
      subject: 'Votre mot de passe a été modifié',
      html
    });

    logger.info(`Email de confirmation de changement de mot de passe envoyé à ${user.email}`);
  } catch (error) {
    logger.error(`Erreur lors de l'envoi de l'email de confirmation de changement de mot de passe à ${user.email}:`, error);
  }
};

// Email de confirmation de commande
const sendOrderConfirmationEmail = async (user, order) => {
  try {
    const template = loadTemplate('order-confirmation');
    const html = template({
      firstName: user.firstName,
      orderNumber: order.orderNumber,
      orderDate: new Date(order.createdAt).toLocaleDateString('fr-FR'),
      orderItems: order.items,
      shippingAddress: order.shippingAddress,
      paymentMethod: order.paymentDetails.method,
      subtotal: order.totals.subtotal.toFixed(2),
      shipping: order.totals.shipping.toFixed(2),
      tax: order.totals.tax.toFixed(2),
      total: order.totals.total.toFixed(2),
      currency: order.totals.currency,
      trackingUrl: `${process.env.FRONTEND_URL}/orders/tracking/${order.orderNumber}`,
      appName: process.env.APP_NAME || 'Dropshipping App',
      supportEmail: process.env.SUPPORT_EMAIL || 'support@dropshipping-app.com',
      year: new Date().getFullYear()
    });

    await sendEmail({
      to: user.email,
      subject: `Confirmation de votre commande #${order.orderNumber}`,
      html
    });

    logger.info(`Email de confirmation de commande envoyé à ${user.email} pour la commande #${order.orderNumber}`);
  } catch (error) {
    logger.error(`Erreur lors de l'envoi de l'email de confirmation de commande à ${user.email}:`, error);
  }
};

// Email de mise à jour de statut de commande
const sendOrderStatusUpdateEmail = async (user, order, previousStatus) => {
  try {
    const template = loadTemplate('order-status-update');
    const html = template({
      firstName: user.firstName,
      orderNumber: order.orderNumber,
      previousStatus,
      newStatus: order.status,
      statusDate: new Date().toLocaleDateString('fr-FR'),
      trackingUrl: `${process.env.FRONTEND_URL}/orders/tracking/${order.orderNumber}`,
      trackingNumber: order.trackingNumber || 'Non disponible',
      estimatedDelivery: order.estimatedDelivery ? new Date(order.estimatedDelivery).toLocaleDateString('fr-FR') : 'Non disponible',
      appName: process.env.APP_NAME || 'Dropshipping App',
      supportEmail: process.env.SUPPORT_EMAIL || 'support@dropshipping-app.com',
      year: new Date().getFullYear()
    });

    await sendEmail({
      to: user.email,
      subject: `Mise à jour de votre commande #${order.orderNumber}`,
      html
    });

    logger.info(`Email de mise à jour de statut de commande envoyé à ${user.email} pour la commande #${order.orderNumber}`);
  } catch (error) {
    logger.error(`Erreur lors de l'envoi de l'email de mise à jour de statut de commande à ${user.email}:`, error);
  }
};

// Email de notification d'erreur de paiement
const sendPaymentFailureEmail = async (user, order, errorDetails) => {
  try {
    const template = loadTemplate('payment-failure');
    const html = template({
      firstName: user.firstName,
      orderNumber: order.orderNumber,
      errorMessage: errorDetails.message,
      retryUrl: `${process.env.FRONTEND_URL}/checkout/retry/${order._id}`,
      appName: process.env.APP_NAME || 'Dropshipping App',
      supportEmail: process.env.SUPPORT_EMAIL || 'support@dropshipping-app.com',
      year: new Date().getFullYear()
    });

    await sendEmail({
      to: user.email,
      subject: `Problème de paiement pour votre commande #${order.orderNumber}`,
      html
    });

    logger.info(`Email de notification d'erreur de paiement envoyé à ${user.email} pour la commande #${order.orderNumber}`);
  } catch (error) {
    logger.error(`Erreur lors de l'envoi de l'email de notification d'erreur de paiement à ${user.email}:`, error);
  }
};

// Email de notification d'alerte de stock
const sendLowStockAlertEmail = async (adminEmail, products) => {
  try {
    const template = loadTemplate('low-stock-alert');
    const html = template({
      products: products.map(p => ({
        id: p._id,
        title: p.title,
        sku: p.sku,
        currentStock: p.stock.quantity,
        threshold: p.stock.lowStockThreshold,
        supplier: p.supplier.name,
        editUrl: `${process.env.FRONTEND_URL}/admin/products/${p._id}`
      })),
      productsCount: products.length,
      dashboardUrl: `${process.env.FRONTEND_URL}/admin/products`,
      appName: process.env.APP_NAME || 'Dropshipping App',
      year: new Date().getFullYear()
    });

    await sendEmail({
      to: adminEmail,
      subject: `Alerte de stock bas pour ${products.length} produit(s)`,
      html
    });

    logger.info(`Email d'alerte de stock bas envoyé à ${adminEmail} pour ${products.length} produit(s)`);
  } catch (error) {
    logger.error(`Erreur lors de l'envoi de l'email d'alerte de stock bas à ${adminEmail}:`, error);
  }
};

// Initialiser le transporteur au démarrage
initTransporter();

module.exports = {
  sendWelcomeEmail,
  sendPasswordResetEmail,
  sendPasswordChangedEmail,
  sendOrderConfirmationEmail,
  sendOrderStatusUpdateEmail,
  sendPaymentFailureEmail,
  sendLowStockAlertEmail
};