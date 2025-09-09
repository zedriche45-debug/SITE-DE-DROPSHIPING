import React, { useState } from 'react';
import { Table, Badge, Button, Pagination } from 'react-bootstrap';
import { formatCurrency, formatDate } from '../../utils/formatters';

const TransactionHistory = ({ transactions, limit, showViewAll, onViewAll }) => {
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = limit || 10;
  
  // Pagination logic
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentTransactions = limit 
    ? transactions.slice(0, limit) 
    : transactions.slice(indexOfFirstItem, indexOfLastItem);
  
  const totalPages = Math.ceil(transactions.length / itemsPerPage);
  
  const getStatusBadge = (status) => {
    switch (status) {
      case 'completed':
        return <Badge bg="success">Complété</Badge>;
      case 'pending':
        return <Badge bg="warning">En attente</Badge>;
      case 'failed':
        return <Badge bg="danger">Échoué</Badge>;
      case 'cancelled':
        return <Badge bg="secondary">Annulé</Badge>;
      default:
        return <Badge bg="info">{status}</Badge>;
    }
  };
  
  const getTransactionTypeLabel = (type) => {
    switch (type) {
      case 'order':
        return 'Vente';
      case 'withdrawal':
        return 'Retrait';
      case 'refund':
        return 'Remboursement';
      case 'fee':
        return 'Frais';
      case 'adjustment':
        return 'Ajustement';
      default:
        return type;
    }
  };
  
  const getAmountClass = (type) => {
    switch (type) {
      case 'order':
      case 'adjustment':
        return 'text-success';
      case 'withdrawal':
      case 'refund':
      case 'fee':
        return 'text-danger';
      default:
        return '';
    }
  };
  
  const getAmountPrefix = (type) => {
    switch (type) {
      case 'order':
      case 'adjustment':
        return '+';
      case 'withdrawal':
      case 'refund':
      case 'fee':
        return '-';
      default:
        return '';
    }
  };
  
  if (transactions.length === 0) {
    return <p className="text-center">Aucune transaction à afficher.</p>;
  }
  
  return (
    <div className="transaction-history">
      <Table responsive hover>
        <thead>
          <tr>
            <th>Date</th>
            <th>Type</th>
            <th>Description</th>
            <th>Montant</th>
            <th>Statut</th>
          </tr>
        </thead>
        <tbody>
          {currentTransactions.map((transaction) => (
            <tr key={transaction._id}>
              <td>{formatDate(transaction.createdAt)}</td>
              <td>{getTransactionTypeLabel(transaction.type)}</td>
              <td>{transaction.description}</td>
              <td className={getAmountClass(transaction.type)}>
                {getAmountPrefix(transaction.type)}{formatCurrency(transaction.amount)}
              </td>
              <td>{getStatusBadge(transaction.status)}</td>
            </tr>
          ))}
        </tbody>
      </Table>
      
      {showViewAll && transactions.length > limit && (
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

export default TransactionHistory;