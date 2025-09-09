import React, { useState } from 'react';
import { Form, Row, Col } from 'react-bootstrap';
import { Line, Bar, Pie } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';

// Register ChartJS components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
);

const AnalyticsChart = ({ data, type }) => {
  const [period, setPeriod] = useState('30days');
  
  if (!data) {
    return <div className="text-center">Aucune donnée disponible</div>;
  }
  
  const handlePeriodChange = (e) => {
    setPeriod(e.target.value);
  };
  
  const getChartData = () => {
    switch (type) {
      case 'revenue':
        return getRevenueChartData();
      case 'distribution':
        return getDistributionChartData();
      case 'orders':
        return getOrdersChartData();
      default:
        return null;
    }
  };
  
  const getRevenueChartData = () => {
    const periodData = data.revenue?.[period] || [];
    
    return {
      labels: periodData.map(item => item.label),
      datasets: [
        {
          label: 'Revenus',
          data: periodData.map(item => item.revenue),
          borderColor: 'rgba(74, 108, 247, 1)',
          backgroundColor: 'rgba(74, 108, 247, 0.1)',
          fill: true,
          tension: 0.4,
        },
        {
          label: 'Bénéfices',
          data: periodData.map(item => item.profit),
          borderColor: 'rgba(46, 125, 50, 1)',
          backgroundColor: 'rgba(46, 125, 50, 0.1)',
          fill: true,
          tension: 0.4,
        }
      ]
    };
  };
  
  const getDistributionChartData = () => {
    const distributionData = data.distribution || {};
    
    return {
      labels: Object.keys(distributionData).map(key => {
        switch (key) {
          case 'products':
            return 'Produits';
          case 'shipping':
            return 'Livraison';
          case 'taxes':
            return 'Taxes';
          case 'fees':
            return 'Frais';
          case 'refunds':
            return 'Remboursements';
          default:
            return key;
        }
      }),
      datasets: [
        {
          data: Object.values(distributionData),
          backgroundColor: [
            'rgba(74, 108, 247, 0.8)',
            'rgba(46, 125, 50, 0.8)',
            'rgba(255, 152, 0, 0.8)',
            'rgba(233, 30, 99, 0.8)',
            'rgba(156, 39, 176, 0.8)'
          ],
          borderWidth: 1,
        }
      ]
    };
  };
  
  const getOrdersChartData = () => {
    const ordersData = data.orders?.[period] || [];
    
    return {
      labels: ordersData.map(item => item.label),
      datasets: [
        {
          label: 'Nombre de commandes',
          data: ordersData.map(item => item.count),
          backgroundColor: 'rgba(74, 108, 247, 0.8)',
        }
      ]
    };
  };
  
  const renderChart = () => {
    const chartData = getChartData();
    
    if (!chartData) {
      return <div className="text-center">Type de graphique non pris en charge</div>;
    }
    
    const options = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'top',
        },
        tooltip: {
          callbacks: {
            label: function(context) {
              let label = context.dataset.label || '';
              if (label) {
                label += ': ';
              }
              if (context.parsed.y !== null) {
                label += new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(context.parsed.y);
              }
              return label;
            }
          }
        }
      },
    };
    
    switch (type) {
      case 'revenue':
        return (
          <div style={{ height: '300px' }}>
            <Line data={chartData} options={options} />
          </div>
        );
      case 'distribution':
        return (
          <div style={{ height: '300px' }}>
            <Pie data={chartData} options={{
              ...options,
              plugins: {
                ...options.plugins,
                tooltip: {
                  callbacks: {
                    label: function(context) {
                      const label = context.label || '';
                      const value = context.parsed || 0;
                      const total = context.dataset.data.reduce((a, b) => a + b, 0);
                      const percentage = Math.round((value / total) * 100);
                      return `${label}: ${new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(value)} (${percentage}%)`;
                    }
                  }
                }
              }
            }} />
          </div>
        );
      case 'orders':
        return (
          <div style={{ height: '300px' }}>
            <Bar data={chartData} options={options} />
          </div>
        );
      default:
        return null;
    }
  };
  
  return (
    <div className="analytics-chart">
      {type === 'distribution' ? null : (
        <Row className="mb-3">
          <Col>
            <Form.Group>
              <Form.Select value={period} onChange={handlePeriodChange}>
                <option value="7days">7 derniers jours</option>
                <option value="30days">30 derniers jours</option>
                <option value="90days">90 derniers jours</option>
                <option value="year">Cette année</option>
              </Form.Select>
            </Form.Group>
          </Col>
        </Row>
      )}
      
      {renderChart()}
    </div>
  );
};

export default AnalyticsChart;