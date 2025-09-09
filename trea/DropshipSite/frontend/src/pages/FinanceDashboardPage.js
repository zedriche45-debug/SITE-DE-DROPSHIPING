import React from 'react';
import FinanceDashboard from '../components/finance/FinanceDashboard';
import { Container } from 'react-bootstrap';
import { useAuth } from '../contexts/AuthContext';
import { Navigate } from 'react-router-dom';

const FinanceDashboardPage = () => {
  const { currentUser, loading } = useAuth();

  if (loading) {
    return (
      <Container className="py-5 text-center">
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">Chargement...</span>
        </div>
      </Container>
    );
  }

  // Rediriger vers la page de connexion si l'utilisateur n'est pas connecté
  if (!currentUser) {
    return <Navigate to="/auth/login" replace />;
  }

  return <FinanceDashboard />;
};

export default FinanceDashboardPage;