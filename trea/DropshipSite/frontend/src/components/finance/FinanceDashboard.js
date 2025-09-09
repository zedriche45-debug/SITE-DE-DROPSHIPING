import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Container, Row, Col, Card, Button, Alert } from 'react-bootstrap';
import BalanceCard from './BalanceCard';
import TransactionHistory from './TransactionHistory';
import WithdrawalForm from './WithdrawalForm';
import AnalyticsChart from './AnalyticsChart';
import WithdrawalHistory from './WithdrawalHistory';
import { useAuth } from '../../contexts/AuthContext';
import './Finance.css';

const FinanceDashboard = () => {
  const [balance, setBalance] = useState(0);
  const [transactions, setTransactions] = useState([]);
  const [withdrawals, setWithdrawals] = useState([]);
  const [analyticsData, setAnalyticsData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');
  const { currentUser } = useAuth();

  useEffect(() => {
    const fetchFinanceData = async () => {
      try {
        setLoading(true);
        setError(null);

        // Fetch balance
        const balanceRes = await axios.get('/api/finance/balance');
        setBalance(balanceRes.data.balance);

        // Fetch recent transactions
        const transactionsRes = await axios.get('/api/finance/transactions', {
          params: { limit: 10 }
        });
        setTransactions(transactionsRes.data.transactions);

        // Fetch withdrawal history
        const withdrawalsRes = await axios.get('/api/finance/withdrawals/history');
        setWithdrawals(withdrawalsRes.data.withdrawals);

        // Fetch analytics data
        const analyticsRes = await axios.get('/api/finance/analytics', {
          params: { period: '30days' }
        });
        setAnalyticsData(analyticsRes.data);

        setLoading(false);
      } catch (err) {
        console.error('Error fetching finance data:', err);
        setError('Une erreur est survenue lors du chargement des données financières.');
        setLoading(false);
      }
    };

    fetchFinanceData();
  }, []);

  const handleWithdrawalSubmit = async (withdrawalData) => {
    try {
      await axios.post('/api/finance/withdrawals/request', withdrawalData);
      
      // Refresh withdrawal history
      const withdrawalsRes = await axios.get('/api/finance/withdrawals/history');
      setWithdrawals(withdrawalsRes.data.withdrawals);
      
      // Refresh balance
      const balanceRes = await axios.get('/api/finance/balance');
      setBalance(balanceRes.data.balance);
      
      return { success: true, message: 'Demande de retrait soumise avec succès' };
    } catch (err) {
      console.error('Error submitting withdrawal:', err);
      return { 
        success: false, 
        message: err.response?.data?.message || 'Une erreur est survenue lors de la demande de retrait'
      };
    }
  };

  const handleCancelWithdrawal = async (withdrawalId) => {
    try {
      await axios.post(`/api/finance/withdrawals/${withdrawalId}/cancel`);
      
      // Refresh withdrawal history
      const withdrawalsRes = await axios.get('/api/finance/withdrawals/history');
      setWithdrawals(withdrawalsRes.data.withdrawals);
      
      // Refresh balance
      const balanceRes = await axios.get('/api/finance/balance');
      setBalance(balanceRes.data.balance);
      
      return { success: true, message: 'Retrait annulé avec succès' };
    } catch (err) {
      console.error('Error cancelling withdrawal:', err);
      return { 
        success: false, 
        message: err.response?.data?.message || 'Une erreur est survenue lors de l\'annulation du retrait'
      };
    }
  };

  if (loading) {
    return (
      <Container className="finance-dashboard py-5">
        <div className="text-center">
          <div className="spinner-border text-primary" role="status">
            <span className="visually-hidden">Chargement...</span>
          </div>
          <p className="mt-2">Chargement des données financières...</p>
        </div>
      </Container>
    );
  }

  if (error) {
    return (
      <Container className="finance-dashboard py-5">
        <Alert variant="danger">{error}</Alert>
        <Button 
          variant="primary" 
          onClick={() => window.location.reload()}
        >
          Réessayer
        </Button>
      </Container>
    );
  }

  return (
    <Container className="finance-dashboard py-5">
      <h1 className="mb-4">Tableau de Bord Financier</h1>
      
      <div className="dashboard-tabs mb-4">
        <Button 
          variant={activeTab === 'overview' ? 'primary' : 'outline-primary'}
          onClick={() => setActiveTab('overview')}
          className="me-2"
        >
          Aperçu
        </Button>
        <Button 
          variant={activeTab === 'transactions' ? 'primary' : 'outline-primary'}
          onClick={() => setActiveTab('transactions')}
          className="me-2"
        >
          Transactions
        </Button>
        <Button 
          variant={activeTab === 'withdrawals' ? 'primary' : 'outline-primary'}
          onClick={() => setActiveTab('withdrawals')}
          className="me-2"
        >
          Retraits
        </Button>
        <Button 
          variant={activeTab === 'analytics' ? 'primary' : 'outline-primary'}
          onClick={() => setActiveTab('analytics')}
        >
          Analyses
        </Button>
      </div>
      
      {activeTab === 'overview' && (
        <Row>
          <Col md={6} lg={4} className="mb-4">
            <BalanceCard balance={balance} />
          </Col>
          <Col md={6} lg={8} className="mb-4">
            <Card className="h-100">
              <Card.Header>Transactions Récentes</Card.Header>
              <Card.Body>
                <TransactionHistory 
                  transactions={transactions} 
                  limit={5} 
                  showViewAll={true} 
                  onViewAll={() => setActiveTab('transactions')} 
                />
              </Card.Body>
            </Card>
          </Col>
          <Col md={12} lg={8} className="mb-4">
            <Card>
              <Card.Header>Aperçu des Revenus</Card.Header>
              <Card.Body>
                <AnalyticsChart data={analyticsData} type="revenue" />
              </Card.Body>
            </Card>
          </Col>
          <Col md={12} lg={4} className="mb-4">
            <Card>
              <Card.Header>Retraits Récents</Card.Header>
              <Card.Body>
                <WithdrawalHistory 
                  withdrawals={withdrawals} 
                  limit={3} 
                  showViewAll={true} 
                  onViewAll={() => setActiveTab('withdrawals')} 
                  onCancelWithdrawal={handleCancelWithdrawal}
                />
              </Card.Body>
            </Card>
          </Col>
        </Row>
      )}
      
      {activeTab === 'transactions' && (
        <Card>
          <Card.Header>Historique des Transactions</Card.Header>
          <Card.Body>
            <TransactionHistory 
              transactions={transactions} 
              showViewAll={false} 
            />
          </Card.Body>
        </Card>
      )}
      
      {activeTab === 'withdrawals' && (
        <Row>
          <Col md={12} lg={4} className="mb-4">
            <Card>
              <Card.Header>Demande de Retrait</Card.Header>
              <Card.Body>
                <WithdrawalForm 
                  onSubmit={handleWithdrawalSubmit} 
                  availableBalance={balance} 
                />
              </Card.Body>
            </Card>
          </Col>
          <Col md={12} lg={8} className="mb-4">
            <Card>
              <Card.Header>Historique des Retraits</Card.Header>
              <Card.Body>
                <WithdrawalHistory 
                  withdrawals={withdrawals} 
                  showViewAll={false} 
                  onCancelWithdrawal={handleCancelWithdrawal}
                />
              </Card.Body>
            </Card>
          </Col>
        </Row>
      )}
      
      {activeTab === 'analytics' && (
        <Card>
          <Card.Header>Analyses Financières</Card.Header>
          <Card.Body>
            <Row>
              <Col md={12} className="mb-4">
                <h4>Revenus par Période</h4>
                <AnalyticsChart data={analyticsData} type="revenue" />
              </Col>
              <Col md={6} className="mb-4">
                <h4>Répartition des Revenus</h4>
                <AnalyticsChart data={analyticsData} type="distribution" />
              </Col>
              <Col md={6} className="mb-4">
                <h4>Tendances des Commandes</h4>
                <AnalyticsChart data={analyticsData} type="orders" />
              </Col>
            </Row>
          </Card.Body>
        </Card>
      )}
    </Container>
  );
};

export default FinanceDashboard;