import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { getPortfolios, createPortfolio, getTransactions } from '../services/portfolio';
import { Activity, PlusCircle, TrendingUp, TrendingDown, Clock, ArrowRight, Network } from 'lucide-react';
import TradeModal from '../components/portfolio/TradeModal';
import { getStockDetails } from '../services/stocks';

const formatPrice = (price) => {
  if (price === undefined || price === null) return '--';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(price);
};

export default function Portfolio() {
  const navigate = useNavigate();
  const [portfolios, setPortfolios] = useState(null);
  const [activePortfolio, setActivePortfolio] = useState(null);
  const [transactions, setTransactions] = useState([]);
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [creating, setCreating] = useState(false);
  const [newPortfolioName, setNewPortfolioName] = useState('');

  // Trade Modal State
  const [tradeModal, setTradeModal] = useState({
    isOpen: false,
    type: 'BUY',
    stock: null,
    ownedQuantity: 0
  });

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const ports = await getPortfolios();
      setPortfolios(ports);
      if (ports && ports.length > 0) {
        setActivePortfolio(ports[0]);
        const trans = await getTransactions(ports[0].id);
        setTransactions(trans);
      }
    } catch (err) {
      setError(err.message || 'Failed to load portfolio data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCreatePortfolio = async (e) => {
    e.preventDefault();
    if (!newPortfolioName.trim()) return;

    setCreating(true);
    try {
      await createPortfolio(newPortfolioName);
      await fetchData(); // Refresh data to load the new portfolio
    } catch (err) {
      setError(err.message || 'Failed to create portfolio.');
    } finally {
      setCreating(false);
    }
  };

  const handleSellClick = (holding) => {
    setTradeModal({
      isOpen: true,
      type: 'SELL',
      stock: {
        symbol: holding.symbol,
        currentPrice: holding.averageBuyPrice, // Fallback if live price not immediately available
      },
      ownedQuantity: holding.quantity
    });

    // Attempt to fetch live price for accurate selling
    getStockDetails(holding.symbol).then(detail => {
      setTradeModal(prev => ({
        ...prev,
        stock: {
          symbol: holding.symbol,
          currentPrice: detail.currentPrice || holding.averageBuyPrice
        }
      }));
    }).catch(console.error);
  };

  const handleTradeSuccess = () => {
    fetchData(); // Refresh everything after trade
  };

  if (loading && !portfolios) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center">
        <Activity className="h-12 w-12 text-primary animate-spin mb-4" />
        <p className="text-text-secondary text-lg">Loading portfolio...</p>
      </div>
    );
  }

  // --- EMPTY STATE (No Portfolio) ---
  if (portfolios && portfolios.length === 0) {
    return (
      <div className="min-h-screen bg-background font-sans">
        <Navbar />
        <main className="max-w-3xl mx-auto px-4 py-24">
          <div className="bg-card border border-border rounded-2xl p-10 shadow-xl text-center">
            <div className="h-20 w-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-6">
              <TrendingUp className="h-10 w-10 text-primary" />
            </div>
            <h1 className="text-3xl font-bold text-text mb-4">Start Paper Trading</h1>
            <p className="text-text-secondary text-lg mb-8 max-w-lg mx-auto">
              Practice investing with <strong className="text-text">₹1,00,000</strong> virtual cash. 
              <br/>This is simulated money for paper trading. No real money is involved.
            </p>

            <form onSubmit={handleCreatePortfolio} className="max-w-md mx-auto">
              <div className="mb-6 text-left">
                <label className="block text-sm font-semibold text-text mb-2">Portfolio Name</label>
                <input
                  type="text"
                  required
                  value={newPortfolioName}
                  onChange={(e) => setNewPortfolioName(e.target.value)}
                  placeholder="e.g. My Portfolio"
                  className="w-full bg-background border border-border rounded-lg px-4 py-3 text-text focus:outline-none focus:border-primary transition-colors"
                  disabled={creating}
                />
              </div>
              <div className="mb-8 text-left bg-secondary/30 p-4 rounded-lg border border-border">
                <label className="block text-sm text-text-secondary mb-1">Starting Virtual Cash</label>
                <div className="text-xl font-bold text-text">₹1,00,000</div>
              </div>

              {error && <div className="text-red-500 text-sm mb-4">{error}</div>}

              <button
                type="submit"
                disabled={creating || !newPortfolioName.trim()}
                className="w-full bg-primary text-white font-semibold py-4 rounded-xl hover:bg-primary/90 transition-colors flex justify-center items-center"
              >
                {creating ? <Activity className="h-5 w-5 animate-spin" /> : 'Create Portfolio'}
              </button>
            </form>
          </div>
        </main>
      </div>
    );
  }

  if (!activePortfolio) return null;

  // Calculate metrics
  const cashBalance = activePortfolio.cashBalance;
  let investedAmount = 0;
  
  if (activePortfolio.holdings) {
    activePortfolio.holdings.forEach(h => {
      investedAmount += (h.quantity * h.averageBuyPrice);
    });
  }

  return (
    <div className="min-h-screen bg-background pb-12 font-sans">
      <Navbar />
      
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4">
          <div>
            <h1 className="text-3xl font-bold text-text">{activePortfolio.name}</h1>
            <p className="text-text-secondary flex items-center gap-2 mt-1">
              <span className="w-2 h-2 rounded-full bg-green-500"></span> Paper Trading Account
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to={`/portfolio/${activePortfolio.id}/fingraph`} className="bg-secondary text-text hover:bg-secondary/80 border border-border px-5 py-2.5 rounded-lg font-semibold transition-colors flex items-center gap-2">
              <Network size={18} />
              FinGraph
            </Link>
            <Link to={`/portfolio/${activePortfolio.id}/risk`} className="bg-secondary text-text hover:bg-secondary/80 border border-border px-5 py-2.5 rounded-lg font-semibold transition-colors flex items-center gap-2">
              <Activity size={18} />
              Risk Analysis
            </Link>
            <Link to="/explore" className="bg-primary/10 text-primary border border-primary/20 hover:bg-primary/20 px-5 py-2.5 rounded-lg font-semibold transition-colors flex items-center gap-2">
              <PlusCircle size={18} />
              Explore Stocks
            </Link>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
          <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
            <h3 className="text-sm font-medium text-text-secondary mb-2">Available Cash</h3>
            <div className="text-3xl font-bold text-text">{formatPrice(cashBalance)}</div>
          </div>
          <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
            <h3 className="text-sm font-medium text-text-secondary mb-2">Invested Amount</h3>
            <div className="text-3xl font-bold text-text">{formatPrice(investedAmount)}</div>
          </div>
          <div className="bg-card border border-border rounded-xl p-6 shadow-sm bg-gradient-to-br from-card to-secondary/30">
            <h3 className="text-sm font-medium text-text-secondary mb-2">Total Value (Cost Basis)</h3>
            <div className="text-3xl font-bold text-text">{formatPrice(cashBalance + investedAmount)}</div>
            <div className="text-xs text-text-secondary mt-2 flex items-center gap-1">
              <AlertCircle size={12} /> Based on average buy price.
            </div>
          </div>
        </div>

        {/* Holdings */}
        <div className="mb-10">
          <h2 className="text-xl font-bold text-text mb-4">Holdings</h2>
          {activePortfolio.holdings && activePortfolio.holdings.length > 0 ? (
            <div className="bg-card border border-border rounded-xl overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[600px]">
                  <thead>
                    <tr className="bg-secondary/50">
                      <th className="p-4 font-medium text-text-secondary border-b border-border">Stock</th>
                      <th className="p-4 font-medium text-text-secondary border-b border-border">Quantity</th>
                      <th className="p-4 font-medium text-text-secondary border-b border-border">Avg Price</th>
                      <th className="p-4 font-medium text-text-secondary border-b border-border">Total Invested</th>
                      <th className="p-4 font-medium text-text-secondary border-b border-border text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {activePortfolio.holdings.map(holding => (
                      <tr key={holding.symbol} className="hover:bg-secondary/20 transition-colors">
                        <td className="p-4">
                          <Link to={`/stocks/${holding.symbol}`} className="font-bold text-text hover:text-primary transition-colors">
                            {holding.symbol}
                          </Link>
                          <div className="text-sm text-text-secondary truncate max-w-[200px]">{holding.name}</div>
                        </td>
                        <td className="p-4 font-medium text-text">{holding.quantity}</td>
                        <td className="p-4 text-text">{formatPrice(holding.averageBuyPrice)}</td>
                        <td className="p-4 font-medium text-text">{formatPrice(holding.quantity * holding.averageBuyPrice)}</td>
                        <td className="p-4 text-right">
                          <button 
                            onClick={() => handleSellClick(holding)}
                            className="bg-red-500/10 text-red-500 hover:bg-red-500/20 px-4 py-1.5 rounded-md font-semibold transition-colors text-sm border border-red-500/20"
                          >
                            Sell
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="bg-card border border-border border-dashed rounded-xl p-10 text-center">
              <p className="text-text-secondary text-lg mb-4">No holdings yet.</p>
              <p className="text-text-secondary mb-6">Research a stock and start your first paper trade.</p>
              <Link to="/explore" className="inline-flex items-center gap-2 text-primary font-medium hover:underline">
                Explore Stocks <ArrowRight size={16} />
              </Link>
            </div>
          )}
        </div>

        {/* Transactions */}
        <div>
          <h2 className="text-xl font-bold text-text mb-4 flex items-center gap-2">
            <Clock size={20} className="text-text-secondary" /> Recent Transactions
          </h2>
          {transactions && transactions.length > 0 ? (
            <div className="bg-card border border-border rounded-xl overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[600px]">
                  <thead>
                    <tr className="bg-secondary/50">
                      <th className="p-4 font-medium text-text-secondary border-b border-border">Date</th>
                      <th className="p-4 font-medium text-text-secondary border-b border-border">Type</th>
                      <th className="p-4 font-medium text-text-secondary border-b border-border">Stock</th>
                      <th className="p-4 font-medium text-text-secondary border-b border-border text-right">Qty</th>
                      <th className="p-4 font-medium text-text-secondary border-b border-border text-right">Price</th>
                      <th className="p-4 font-medium text-text-secondary border-b border-border text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {transactions.map(tx => (
                      <tr key={tx.id} className="hover:bg-secondary/10 transition-colors">
                        <td className="p-4 text-sm text-text-secondary">
                          {new Date(tx.createdAt).toLocaleDateString()} {new Date(tx.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                        </td>
                        <td className="p-4">
                          <span className={`inline-flex px-2 py-0.5 rounded text-xs font-bold ${tx.type === 'BUY' ? 'bg-green-500/10 text-green-500' : 'bg-red-500/10 text-red-500'}`}>
                            {tx.type}
                          </span>
                        </td>
                        <td className="p-4 font-bold text-text">{tx.symbol}</td>
                        <td className="p-4 text-right text-text">{tx.quantity}</td>
                        <td className="p-4 text-right text-text-secondary">{formatPrice(tx.price)}</td>
                        <td className="p-4 text-right font-medium text-text">{formatPrice(tx.totalAmount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="bg-card border border-border rounded-xl p-8 text-center text-text-secondary">
              No transactions found.
            </div>
          )}
        </div>
      </main>

      {/* Trade Modal */}
      <TradeModal 
        isOpen={tradeModal.isOpen}
        onClose={() => setTradeModal({ ...tradeModal, isOpen: false })}
        type={tradeModal.type}
        stock={tradeModal.stock}
        portfolioId={activePortfolio.id}
        availableCash={activePortfolio.cashBalance}
        ownedQuantity={tradeModal.ownedQuantity}
        onSuccess={handleTradeSuccess}
      />
    </div>
  );
}
// Small icon helper
const AlertCircle = ({ size }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
);
