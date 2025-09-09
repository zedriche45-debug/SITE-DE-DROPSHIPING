import React, { useState, useEffect } from 'react';
import { Form, Button, Alert, InputGroup } from 'react-bootstrap';
import { formatCurrency } from '../../utils/formatters';
import axios from 'axios';

const WithdrawalForm = ({ onSubmit, availableBalance }) => {
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('bank_transfer');
  const [paymentDetails, setPaymentDetails] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [formErrors, setFormErrors] = useState({});

  useEffect(() => {
    // Fetch available payment methods
    const fetchPaymentMethods = async () => {
      try {
        const response = await axios.get('/api/finance/payment-methods');
        setPaymentMethods(response.data.paymentMethods);
        
        // Set default payment method if available
        if (response.data.paymentMethods.length > 0) {
          setPaymentMethod(response.data.paymentMethods[0].id);
        }
      } catch (err) {
        console.error('Error fetching payment methods:', err);
        setError('Impossible de charger les méthodes de paiement disponibles.');
      }
    };

    fetchPaymentMethods();
  }, []);

  const validateForm = () => {
    const errors = {};
    const numAmount = parseFloat(amount);

    if (!amount || isNaN(numAmount)) {
      errors.amount = 'Veuillez entrer un montant valide';
    } else if (numAmount <= 0) {
      errors.amount = 'Le montant doit être supérieur à 0';
    } else if (numAmount > availableBalance) {
      errors.amount = 'Le montant dépasse votre solde disponible';
    }

    // Validate payment details based on selected method
    if (paymentMethod === 'bank_transfer') {
      if (!paymentDetails.accountName) {
        errors.accountName = 'Veuillez entrer le nom du titulaire du compte';
      }
      if (!paymentDetails.accountNumber) {
        errors.accountNumber = 'Veuillez entrer le numéro de compte';
      }
      if (!paymentDetails.bankName) {
        errors.bankName = 'Veuillez entrer le nom de la banque';
      }
      if (!paymentDetails.swiftCode) {
        errors.swiftCode = 'Veuillez entrer le code SWIFT/BIC';
      }
    } else if (paymentMethod === 'paypal') {
      if (!paymentDetails.email || !/^\S+@\S+\.\S+$/.test(paymentDetails.email)) {
        errors.email = 'Veuillez entrer une adresse email PayPal valide';
      }
    } else if (paymentMethod === 'stripe') {
      if (!paymentDetails.cardNumber) {
        errors.cardNumber = 'Veuillez entrer le numéro de carte';
      }
      if (!paymentDetails.expiryDate) {
        errors.expiryDate = 'Veuillez entrer la date d\'expiration';
      }
      if (!paymentDetails.cvv) {
        errors.cvv = 'Veuillez entrer le code de sécurité';
      }
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }
    
    setLoading(true);
    setError(null);
    setSuccess(null);
    
    try {
      const withdrawalData = {
        amount: parseFloat(amount),
        paymentMethod,
        paymentDetails
      };
      
      const result = await onSubmit(withdrawalData);
      
      if (result.success) {
        setSuccess(result.message);
        // Reset form
        setAmount('');
        setPaymentDetails({});
      } else {
        setError(result.message);
      }
    } catch (err) {
      setError('Une erreur est survenue lors de la demande de retrait.');
      console.error('Error in withdrawal form:', err);
    } finally {
      setLoading(false);
    }
  };
  
  const renderPaymentMethodFields = () => {
    switch (paymentMethod) {
      case 'bank_transfer':
        return (
          <>
            <Form.Group className="mb-3">
              <Form.Label>Nom du Titulaire</Form.Label>
              <Form.Control
                type="text"
                value={paymentDetails.accountName || ''}
                onChange={(e) => setPaymentDetails({...paymentDetails, accountName: e.target.value})}
                isInvalid={!!formErrors.accountName}
              />
              <Form.Control.Feedback type="invalid">
                {formErrors.accountName}
              </Form.Control.Feedback>
            </Form.Group>
            
            <Form.Group className="mb-3">
              <Form.Label>Numéro de Compte / IBAN</Form.Label>
              <Form.Control
                type="text"
                value={paymentDetails.accountNumber || ''}
                onChange={(e) => setPaymentDetails({...paymentDetails, accountNumber: e.target.value})}
                isInvalid={!!formErrors.accountNumber}
              />
              <Form.Control.Feedback type="invalid">
                {formErrors.accountNumber}
              </Form.Control.Feedback>
            </Form.Group>
            
            <Form.Group className="mb-3">
              <Form.Label>Nom de la Banque</Form.Label>
              <Form.Control
                type="text"
                value={paymentDetails.bankName || ''}
                onChange={(e) => setPaymentDetails({...paymentDetails, bankName: e.target.value})}
                isInvalid={!!formErrors.bankName}
              />
              <Form.Control.Feedback type="invalid">
                {formErrors.bankName}
              </Form.Control.Feedback>
            </Form.Group>
            
            <Form.Group className="mb-3">
              <Form.Label>Code SWIFT/BIC</Form.Label>
              <Form.Control
                type="text"
                value={paymentDetails.swiftCode || ''}
                onChange={(e) => setPaymentDetails({...paymentDetails, swiftCode: e.target.value})}
                isInvalid={!!formErrors.swiftCode}
              />
              <Form.Control.Feedback type="invalid">
                {formErrors.swiftCode}
              </Form.Control.Feedback>
            </Form.Group>
          </>
        );
        
      case 'paypal':
        return (
          <Form.Group className="mb-3">
            <Form.Label>Email PayPal</Form.Label>
            <Form.Control
              type="email"
              value={paymentDetails.email || ''}
              onChange={(e) => setPaymentDetails({...paymentDetails, email: e.target.value})}
              isInvalid={!!formErrors.email}
            />
            <Form.Control.Feedback type="invalid">
              {formErrors.email}
            </Form.Control.Feedback>
          </Form.Group>
        );
        
      case 'stripe':
        return (
          <>
            <Form.Group className="mb-3">
              <Form.Label>Numéro de Carte</Form.Label>
              <Form.Control
                type="text"
                value={paymentDetails.cardNumber || ''}
                onChange={(e) => setPaymentDetails({...paymentDetails, cardNumber: e.target.value})}
                isInvalid={!!formErrors.cardNumber}
              />
              <Form.Control.Feedback type="invalid">
                {formErrors.cardNumber}
              </Form.Control.Feedback>
            </Form.Group>
            
            <Form.Group className="mb-3">
              <Form.Label>Date d'Expiration</Form.Label>
              <Form.Control
                type="text"
                placeholder="MM/AA"
                value={paymentDetails.expiryDate || ''}
                onChange={(e) => setPaymentDetails({...paymentDetails, expiryDate: e.target.value})}
                isInvalid={!!formErrors.expiryDate}
              />
              <Form.Control.Feedback type="invalid">
                {formErrors.expiryDate}
              </Form.Control.Feedback>
            </Form.Group>
            
            <Form.Group className="mb-3">
              <Form.Label>Code de Sécurité (CVV)</Form.Label>
              <Form.Control
                type="text"
                value={paymentDetails.cvv || ''}
                onChange={(e) => setPaymentDetails({...paymentDetails, cvv: e.target.value})}
                isInvalid={!!formErrors.cvv}
              />
              <Form.Control.Feedback type="invalid">
                {formErrors.cvv}
              </Form.Control.Feedback>
            </Form.Group>
          </>
        );
        
      default:
        return null;
    }
  };

  return (
    <div className="withdrawal-form">
      {error && <Alert variant="danger">{error}</Alert>}
      {success && <Alert variant="success">{success}</Alert>}
      
      <Form onSubmit={handleSubmit}>
        <Form.Group className="mb-3">
          <Form.Label>Montant à Retirer</Form.Label>
          <InputGroup>
            <InputGroup.Text>€</InputGroup.Text>
            <Form.Control
              type="number"
              step="0.01"
              min="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              isInvalid={!!formErrors.amount}
            />
            <Form.Control.Feedback type="invalid">
              {formErrors.amount}
            </Form.Control.Feedback>
          </InputGroup>
          <Form.Text className="text-muted">
            Solde disponible: {formatCurrency(availableBalance)}
          </Form.Text>
        </Form.Group>
        
        <Form.Group className="mb-3">
          <Form.Label>Méthode de Paiement</Form.Label>
          <Form.Select
            value={paymentMethod}
            onChange={(e) => {
              setPaymentMethod(e.target.value);
              setPaymentDetails({});
            }}
          >
            {paymentMethods.length > 0 ? (
              paymentMethods.map(method => (
                <option key={method.id} value={method.id}>
                  {method.name}
                </option>
              ))
            ) : (
              <>
                <option value="bank_transfer">Virement Bancaire</option>
                <option value="paypal">PayPal</option>
                <option value="stripe">Carte Bancaire</option>
              </>
            )}
          </Form.Select>
        </Form.Group>
        
        {renderPaymentMethodFields()}
        
        <Button 
          variant="primary" 
          type="submit" 
          disabled={loading || availableBalance <= 0}
          className="w-100"
        >
          {loading ? 'Traitement en cours...' : 'Demander le Retrait'}
        </Button>
        
        {availableBalance <= 0 && (
          <Alert variant="warning" className="mt-3">
            Vous n'avez pas de fonds disponibles pour effectuer un retrait.
          </Alert>
        )}
      </Form>
    </div>
  );
};

export default WithdrawalForm;