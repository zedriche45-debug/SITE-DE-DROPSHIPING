import React from 'react';
import { Card, Button } from 'react-bootstrap';
import { formatCurrency } from '../../utils/formatters';

const BalanceCard = ({ balance }) => {
  return (
    <Card className="balance-card h-100">
      <Card.Body className="text-center">
        <h5 className="text-muted mb-3">Solde Disponible</h5>
        <h2 className="balance-amount mb-3">{formatCurrency(balance)}</h2>
        <p className="text-muted mb-4">Montant disponible pour retrait</p>
        <Button 
          variant="primary" 
          href="#withdrawals"
          onClick={(e) => {
            e.preventDefault();
            document.querySelector('button[data-tab="withdrawals"]')?.click();
          }}
        >
          Demander un Retrait
        </Button>
      </Card.Body>
    </Card>
  );
};

export default BalanceCard;