import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { getRiskAnalysis, getPortfolio } from '../services/portfolio';
import { ArrowLeft, RefreshCw, AlertCircle, TrendingUp, Activity, ShieldAlert, BarChart2, Info } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip, Legend } from 'recharts';

const COLORS = ['#10B981', '#3B82F6', '#8B5CF6', '#EC4899', '#F59E0B', '#14B8A6', '#F43F5E', '#0EA5E9'];

export default function RiskAnalysis() {
  const { portfolioId } = useParams();
  const [portfolioData, setPortfolioData] = useState(null);
  const [riskData, setRiskData] = useState(null);
  const [period, setPeriod] = useState('1Y');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const periods = ['1M', '3M', '6M', '1Y'];

  const fetchRiskData = async (forceRefresh = false) => {
    if (!forceRefresh) setLoading(true);
    else setRefreshing(true);
    
    setError(null);
    try {
      if (!portfolioData) {
        const port = await getPortfolio(portfolioId);
        setPortfolioData(port);
      }
      const data = await getRiskAnalysis(portfolioId, period);
      setRiskData(data);
    } catch (err) {
      setError(err.message || 'Unable to load risk analysis. Please try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchRiskData();
  }, [portfolioId, period]);

  const handlePeriodChange = (p) => {
    if (p !== period) {
      setPeriod(p);
    }
  };

  const formatPercent = (val) => {
    if (val === undefined || val === null) return '--';
    return `${val > 0 ? '+' : ''}${val.toFixed(2)}%`;
  };

  const formatNumber = (val) => {
    if (val === undefined || val === null) return '--';
    return val.toFixed(2);
  };

  const renderContent = () => {
    if (loading) {
      return (
        <div className="animate-pulse space-y-8">
          <div className="h-24 bg-card border border-border rounded-xl"></div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {[1,2,3,4].map(i => <div key={i} className="h-32 bg-card border border-border rounded-xl"></div>)}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="h-80 bg-card border border-border rounded-xl"></div>
            <div className="h-80 bg-card border border-border rounded-xl"></div>
          </div>
        </div>
      );
    }

    if (error) {
      return (
        <div className="bg-card border border-error/50 rounded-xl p-10 text-center flex flex-col items-center justify-center">
          <AlertCircle size={48} className="text-error mb-4" />
          <h2 className="text-xl font-bold text-text mb-2">Error</h2>
          <p className="text-text-secondary mb-6">{error}</p>
          <button 
            onClick={() => fetchRiskData(true)}
            className="bg-primary text-white px-6 py-2 rounded-lg font-semibold hover:bg-primary/90 transition-colors flex items-center gap-2"
          >
            <RefreshCw size={18} /> Retry
          </button>
        </div>
      );
    }

    if (riskData && !riskData.hasHoldings) {
      return (
        <div className="bg-card border border-border rounded-xl p-10 text-center flex flex-col items-center justify-center">
          <ShieldAlert size={48} className="text-text-secondary mb-4" />
          <h2 className="text-xl font-bold text-text mb-2">No Holdings to Analyze</h2>
          <p className="text-text-secondary mb-6">Your portfolio does not have any current holdings. Add some stocks to view risk analysis.</p>
          <Link to={`/portfolio`} className="bg-primary text-white px-6 py-2 rounded-lg font-semibold hover:bg-primary/90 transition-colors">
            Back to Portfolio
          </Link>
        </div>
      );
    }

    if (!riskData) return null;

    // Formatting chart data
    const chartData = riskData.holdings ? riskData.holdings.map(h => ({
      name: h.symbol,
      value: h.allocation
    })) : [];

    // Sorting holdings by allocation desc for the table
    const sortedHoldings = riskData.holdings ? [...riskData.holdings].sort((a,b) => b.allocation - a.allocation) : [];

    return (
      <div className="space-y-8 animate-fadeIn">
        {/* Risk Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
            <h3 className="text-sm font-medium text-text-secondary flex items-center gap-2 mb-2">
              <TrendingUp size={16} /> Portfolio Return
            </h3>
            <div className={`text-3xl font-bold ${riskData.portfolioReturn >= 0 ? 'text-green-500' : 'text-red-500'}`}>
              {formatPercent(riskData.portfolioReturn)}
            </div>
            <p className="text-xs text-text-secondary mt-3">Historical portfolio return for the selected period</p>
          </div>
          
          <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
            <h3 className="text-sm font-medium text-text-secondary flex items-center gap-2 mb-2">
              <Activity size={16} /> Volatility
            </h3>
            <div className="text-3xl font-bold text-text">
              {formatNumber(riskData.portfolioVolatility)}%
            </div>
            <p className="text-xs text-text-secondary mt-3">Historical variability of portfolio returns (annualized)</p>
          </div>
          
          <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
            <h3 className="text-sm font-medium text-text-secondary flex items-center gap-2 mb-2">
              <BarChart2 size={16} /> Max Drawdown
            </h3>
            <div className="text-3xl font-bold text-red-500">
              {formatPercent(riskData.maximumDrawdown)}
            </div>
            <p className="text-xs text-text-secondary mt-3">Largest historical decline from a previous peak</p>
          </div>
          
          <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
            <h3 className="text-sm font-medium text-text-secondary flex items-center gap-2 mb-2">
              <ShieldAlert size={16} /> Sharpe Ratio
            </h3>
            <div className={`text-3xl font-bold ${riskData.sharpeRatio >= 1 ? 'text-green-500' : (riskData.sharpeRatio > 0 ? 'text-yellow-500' : 'text-red-500')}`}>
              {formatNumber(riskData.sharpeRatio)}
            </div>
            <p className="text-xs text-text-secondary mt-3">Risk-adjusted return relative to portfolio volatility</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Portfolio Allocation */}
          <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
            <h2 className="text-xl font-bold text-text mb-6">Portfolio Allocation</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={chartData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={90}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {chartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <RechartsTooltip 
                    formatter={(value) => [`${value.toFixed(2)}%`, 'Allocation']}
                    contentStyle={{ backgroundColor: '#172033', borderColor: '#263247', color: '#F8FAFC' }}
                    itemStyle={{ color: '#F8FAFC' }}
                  />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Holding Risk Table */}
          <div className="bg-card border border-border rounded-xl p-6 shadow-sm flex flex-col">
            <h2 className="text-xl font-bold text-text mb-6">Holding Risk</h2>
            <div className="flex-1 overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-secondary/50">
                    <th className="p-3 font-medium text-text-secondary border-b border-border rounded-tl-lg">Stock</th>
                    <th className="p-3 font-medium text-text-secondary border-b border-border text-right">Allocation</th>
                    <th className="p-3 font-medium text-text-secondary border-b border-border text-right rounded-tr-lg">Volatility</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {sortedHoldings.map((h, i) => (
                    <tr key={h.symbol} className="hover:bg-secondary/20 transition-colors">
                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          <span className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }}></span>
                          <span className="font-bold text-text">{h.symbol}</span>
                        </div>
                      </td>
                      <td className="p-3 text-right font-medium text-text">{h.allocation.toFixed(2)}%</td>
                      <td className="p-3 text-right text-text-secondary">{h.volatility?.toFixed(2)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Correlation Matrix */}
        {riskData.correlationMatrix && Object.keys(riskData.correlationMatrix).length > 0 && (
          <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
            <h2 className="text-xl font-bold text-text mb-6">Stock Correlation Matrix</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-center border-collapse">
                <thead>
                  <tr>
                    <th className="p-3 font-medium text-text-secondary border-b border-border"></th>
                    {Object.keys(riskData.correlationMatrix).map(sym => (
                      <th key={sym} className="p-3 font-medium text-text-secondary border-b border-border">{sym}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {Object.keys(riskData.correlationMatrix).map(rowSym => (
                    <tr key={rowSym}>
                      <td className="p-3 font-bold text-text border-r border-border text-left">{rowSym}</td>
                      {Object.keys(riskData.correlationMatrix[rowSym]).map(colSym => {
                        const val = riskData.correlationMatrix[rowSym][colSym];
                        let bgColor = 'transparent';
                        let textColor = 'text-text';
                        
                        if (rowSym !== colSym) {
                          if (val > 0.7) { bgColor = 'rgba(16, 185, 129, 0.2)'; textColor = 'text-green-400'; }
                          else if (val > 0.3) { bgColor = 'rgba(16, 185, 129, 0.1)'; textColor = 'text-green-300'; }
                          else if (val < -0.3) { bgColor = 'rgba(239, 68, 68, 0.1)'; textColor = 'text-red-300'; }
                          else if (val < -0.7) { bgColor = 'rgba(239, 68, 68, 0.2)'; textColor = 'text-red-400'; }
                        } else {
                          textColor = 'text-text-secondary';
                        }
                        
                        return (
                          <td 
                            key={`${rowSym}-${colSym}`} 
                            className={`p-3 font-medium ${textColor}`}
                            style={{ backgroundColor: bgColor }}
                          >
                            {val.toFixed(2)}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Risk Exposure Insight */}
        {riskData.holdings && riskData.holdings.length > 1 && (
          <div className="bg-primary/10 border border-primary/20 rounded-xl p-6">
            <h3 className="text-lg font-bold text-primary flex items-center gap-2 mb-3">
              <Info size={20} /> Risk Exposure Insight
            </h3>
            <p className="text-text-secondary leading-relaxed">
              This analysis highlights the interaction between your current holdings over the selected period. 
              Stocks with high positive correlation (values closer to 1.00) tend to move in the same direction, 
              which can increase overall portfolio volatility. Conversely, stocks with low or negative correlation 
              can provide diversification benefits by offsetting risk.
            </p>
          </div>
        )}

      </div>
    );
  };

  return (
    <div className="min-h-screen bg-background pb-12 font-sans">
      <Navbar />
      
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <Link to="/portfolio" className="text-text-secondary hover:text-primary transition-colors p-1 bg-secondary rounded-md">
                <ArrowLeft size={18} />
              </Link>
              <h1 className="text-3xl font-bold text-text">Portfolio Risk Analysis</h1>
            </div>
            <p className="text-text-secondary">
              Understand your portfolio performance, risk exposure, and stock relationships.
              {portfolioData && <span className="ml-2 text-primary">({portfolioData.name})</span>}
            </p>
          </div>

          <div className="flex items-center gap-4 w-full md:w-auto">
            {/* Period Selector */}
            <div className="flex bg-secondary p-1 rounded-lg border border-border w-full md:w-auto justify-between">
              {periods.map(p => (
                <button
                  key={p}
                  onClick={() => handlePeriodChange(p)}
                  className={`px-4 py-1.5 rounded-md text-sm font-semibold transition-colors ${
                    period === p 
                      ? 'bg-card text-text shadow-sm border border-border' 
                      : 'text-text-secondary hover:text-text'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
            
            <button 
              onClick={() => fetchRiskData(true)}
              disabled={loading || refreshing}
              className="bg-secondary text-text border border-border hover:bg-secondary/80 p-2 rounded-lg transition-colors flex-shrink-0"
              title="Refresh Data"
            >
              <RefreshCw size={20} className={refreshing ? 'animate-spin text-primary' : ''} />
            </button>
          </div>
        </div>

        {renderContent()}

      </main>
    </div>
  );
}
