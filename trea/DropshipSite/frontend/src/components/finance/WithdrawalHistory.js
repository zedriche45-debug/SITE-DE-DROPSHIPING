import React, { useState } from 'react';
import { Table, Badge, Button, Pagination } from 'react-bootstrap';
import { formatCurrency, formatDate } from '../../utils/formatters';

const WithdrawalHistory = ({ withdrawals, limit, showViewAll, onViewAll, onCancelWithdrawal }) => {
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [actionResult, setActionResult] = useState(null);
  const itemsPerPage = limit || 10;
  
  // Pagination logic
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentWithdrawals = limit 
    ? withdrawals.slice(0, limit) 
    : withdrawals.slice(indexOfFirstItem, indexOfLastItem);
  
  const totalPages = Math.ceil(withdrawals.length / itemsPerPage);
  
  const getStatusBadge = (status) => {
    switch (status) {
      case 'completed':
        return <Badge bg="success">Complété</Badge>;
      case 'pending':
        return <Badge bg="warning">En attente</Badge>;
      case 'processing':
        return <Badge bg="info">En traitement</Badge>;
      case 'failed':
        return <Badge bg="danger">Échoué</Badge>;
      case 'cancelled':
        return <Badge bg="secondary">Annulé</Badge>;
      default:
        return <Badge bg="light">{status}</Badge>;
    }
  };
  
  const getPaymentMethodLabel = (method) => {
    switch (method) {
      case 'bank_transfer':
        return 'Virement Bancaire';
      case 'paypal':
        return 'PayPal';
      case 'stripe':
        return 'Carte Bancaire';
      default:
        return method;
    }
  };
  
  const handleCancelWithdrawal = async (withdrawalId) => {
    if (!onCancelWithdrawal) return;
    
    setLoading(true);
    setActionResult(null);
    
    try {
      const result = await onCancelWithdrawal(withdrawalId);
      setActionResult({
        type: result.success ? 'success' : 'error',
        message: result.message
      });
      
      // Hide the result message after 3 seconds
      setTimeout(() => setActionResult(null), 3000);
    } catch (err) {
      setActionResult({
        type: 'error',
        message: 'Une erreur est survenue lors de l\'annulation du retrait.'
      });
    } finally {
      setLoading(false);
    }
  };
  
  if (withdrawals.length === 0) {
    return <p className="text-center">Aucun retrait à afficher.</p>;
  }
  
  return (
    <div className="withdrawal-history">
      {actionResult && (
        <div className={`alert alert-${actionResult.type === 'success' ? 'success' : 'danger'} mb-3`}>
          {actionResult.message}
        </div>
      )}
      
      <Table responsive hover>
        <thead>
          <tr>
            <th>Date</th>
            <th>Montant</th>
            <th>Méthode</th>
            <th>Statut</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {currentWithdrawals.map((withdrawal) => (
            <tr key={withdrawal._id}>
              <td>{formatDate(withdrawal.createdAt)}</td>
              <td>{formatCurrency(withdrawal.amount)}</td>
              <td>{getPaymentMethodLabel(withdrawal.paymentMethod)}</td>
              <td>{getStatusBadge(withdrawal.status)}</td>
              <td>
                {withdrawal.status === 'pending' && (
                  <Button 
                    variant="outline-danger" 
                    size="sm"
                    disabled={loading}
                    onClick={() => handleCancelWithdrawal(withdrawal._id)}
                  >
                    Annuler
                  </Button>
                )}
                {withdrawal.status === 'completed' && withdrawal.reference && (
                  <span className="text-muted small">
                    Réf: {withdrawal.reference}
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
      
      {showViewAll && withdrawals.length > limit && (
        <div className="text-center mt-3">
          <Button variant="outline-primary" onClick={onViewAll}>
            Voir tout l'historique
          </Button>
        </div>
      )}
      
      {!limit && totalPages > 1 && (
        <Pagination className="justify-content-center mt-4">
          <Pagination.First 
            onClick={() => setCurrentPage(1)} 
            disabled={currentPage === 1} 
          />
          <Pagination.Prev 
            onClick={() => setCurrentPage(currentPage - 1)} 
            disabled={currentPage === 1} 
          />
          
          {[...Array(totalPages).keys()].map(number => (
            <Pagination.Item
              key={number + 1}
              active={number + 1 === currentPage}
              onClick={() => setCurrentPage(number + 1)}
            >
              {number + 1}
            </Pagination.Item>
          ))}
          
          <Pagination.Next 
            onClick={() => setCurrentPage(currentPage + 1)} 
            disabled={currentPage === totalPages} 
          />
          <Pagination.Last 
            onClick={() => setCurrentPage(totalPages)} 
            disabled={currentPage === totalPages} 
          />
        </Pagination>
      )}
    </div>
  );
};

export default WithdrawalHistory;