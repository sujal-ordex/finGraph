import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, AlertTriangle, ArrowLeft } from 'lucide-react';
import { getCompareStocks } from '../services/stocks';
import Navbar from '../components/Navbar';
import { useCompare } from '../context/CompareContext';
import StockSelector from '../components/comparison/StockSelector';
import StockComparisonCard from '../components/comparison/StockComparisonCard';
import PriceComparisonChart from '../components/comparison/PriceComparisonChart';
import ComparisonTable from '../components/comparison/ComparisonTable';

export default function StockCompare() {
  const { compareList } = useCompare();
  
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [period, setPeriod] = useState('3M');
  const [lastCompared, setLastCompared] = useState([]);
  const [hasCompared, setHasCompared] = useState(false);

  // Determine if we need to show the empty state
  const isReadyToCompare = compareList.length >= 2;

  const handleCompare = async () => {
    if (!isReadyToCompare) return;

    setLoading(true);
    setError(null);
    try {
      const response = await getCompareStocks(compareList, period);
      setData(response);
      setHasCompared(true);
      setLastCompared([...compareList]);
    } catch (err) {
      setError(err.message || 'Unable to load comparison data. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // If period changes, refetch if we already compared
  useEffect(() => {
    if (hasCompared && isReadyToCompare) {
      handleCompare();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period]);

  return (
    <div className="min-h-screen bg-background pb-12 font-sans">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Header Section */}
        <div className="mb-8">
          <Link to="/explore" className="flex items-center gap-2 text-text-secondary hover:text-text transition-colors w-fit mb-4">
            <ArrowLeft size={18} />
            <span className="text-sm font-medium">Back to Explore</span>
          </Link>
          <h1 className="text-3xl font-bold text-text">Compare Stocks</h1>
          <p className="text-text-secondary text-lg mt-1">
            Compare performance, volatility and risk across stocks.
          </p>
        </div>

        {/* Stock Selection & Controls */}
        <div className="bg-card border border-border p-6 rounded-xl shadow-sm mb-8 flex flex-col lg:flex-row lg:items-start justify-between gap-6">
          <div className="flex-1 w-full">
            <h2 className="text-sm font-semibold text-text mb-3">SELECT STOCKS</h2>
            <StockSelector />
          </div>
          
          <div className="flex flex-col sm:flex-row gap-4 lg:items-end">
            <div>
              <h2 className="text-sm font-semibold text-text mb-3">PERIOD</h2>
              <div className="flex items-center gap-1 bg-secondary p-1 rounded-lg border border-border">
                {['1M', '3M', '6M', '1Y'].map(p => (
                  <button
                    key={p}
                    onClick={() => setPeriod(p)}
                    className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${period === p ? 'bg-primary text-white shadow-sm' : 'text-text-secondary hover:text-text'}`}
                    disabled={loading}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
            <button 
              onClick={handleCompare}
              disabled={!isReadyToCompare || loading}
              className={`px-6 py-2.5 rounded-lg font-semibold shadow-sm transition-colors flex items-center justify-center min-w-[160px] h-[42px] ${
                !isReadyToCompare || loading 
                  ? 'bg-secondary text-text-secondary cursor-not-allowed opacity-70' 
                  : 'bg-primary text-white hover:bg-primary/90'
              }`}
            >
              {loading ? (
                <>
                  <Activity className="h-5 w-5 animate-spin mr-2" />
                  Analyzing...
                </>
              ) : 'Compare Stocks'}
            </button>
          </div>
        </div>

        {/* Not enough stocks selected feedback */}
        {!isReadyToCompare && compareList.length === 1 && (
          <div className="bg-yellow-500/10 border border-yellow-500/30 text-yellow-600 rounded-lg p-4 mb-8 flex items-center gap-3">
            <AlertTriangle className="h-5 w-5 flex-shrink-0" />
            <p>Select at least 2 stocks to compare.</p>
          </div>
        )}

        {/* Empty State */}
        {!hasCompared && !loading && !error && (
          <div className="text-center py-24 bg-card rounded-xl border border-border shadow-sm border-dashed">
            <Activity className="h-16 w-16 text-primary/40 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-text mb-2">Compare stocks</h2>
            <p className="text-text-secondary max-w-md mx-auto">
              Select at least two stocks to analyze their performance and risk.
            </p>
          </div>
        )}

        {/* Error State */}
        {error && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-8 text-center mb-8">
            <AlertTriangle className="h-12 w-12 text-red-500 mx-auto mb-3" />
            <h3 className="text-lg font-bold text-text mb-1">Comparison Failed</h3>
            <p className="text-red-400">{error}</p>
          </div>
        )}

        {/* Results */}
        {hasCompared && !loading && !error && data?.stocks && (
          <div className="animate-fade-in space-y-8">
            {/* Comparison Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {data.stocks.map(stock => (
                <StockComparisonCard key={stock.symbol} stock={stock} period={data.period} />
              ))}
            </div>

            {/* Chart */}
            <PriceComparisonChart stocks={data.stocks} />

            {/* Table */}
            <ComparisonTable stocks={data.stocks} />
          </div>
        )}
      </main>
    </div>
  );
}
