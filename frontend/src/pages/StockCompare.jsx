import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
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
  const [hasCompared, setHasCompared] = useState(false);

  const isReadyToCompare = compareList.length >= 2;

  const handleCompare = async () => {
    if (!isReadyToCompare) return;

    setLoading(true);
    setError(null);
    try {
      const response = await getCompareStocks(compareList, period);
      setData(response);
      setHasCompared(true);
    } catch (err) {
      setError(err.message || 'Unable to load comparison data. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (hasCompared && isReadyToCompare) {
      handleCompare();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period]);

  return (
    <div className="min-vh-100 pb-5">
      <Navbar />

      <main className="container py-4">
        <div className="mb-4">
          <Link to="/explore" className="text-decoration-none text-muted small d-inline-block mb-2">
            <i className="fa-solid fa-arrow-left me-1"></i> Back to Explore
          </Link>
          <h2 className="fw-bold mb-1">Compare Stocks</h2>
          <p className="text-muted mb-0">
            Compare performance, volatility and risk across stocks.
          </p>
        </div>

        {/* Controls */}
        <div className="fg-card p-4 mb-4">
          <div className="row g-4 align-items-end">
            <div className="col-lg-7">
              <div className="small fw-semibold text-muted text-uppercase mb-2">
                Select Stocks
              </div>
              <StockSelector />
            </div>

            <div className="col-lg-5 d-flex flex-column flex-sm-row justify-content-lg-end align-items-sm-end gap-3">
              <div>
                <div className="small fw-semibold text-muted text-uppercase mb-2">Period</div>
                <div className="btn-group" role="group" aria-label="Comparison period">
                  {['1M', '3M', '6M', '1Y'].map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPeriod(p)}
                      disabled={loading}
                      className={`btn btn-sm ${
                        period === p ? 'btn-primary' : 'btn-outline-secondary'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={handleCompare}
                disabled={!isReadyToCompare || loading}
                className="btn btn-primary px-4"
              >
                {loading ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-2" role="status"></span>
                    Analyzing...
                  </>
                ) : (
                  'Compare Stocks'
                )}
              </button>
            </div>
          </div>
        </div>

        {!isReadyToCompare && compareList.length === 1 && (
          <div className="alert alert-warning d-flex align-items-center gap-2 mb-4" role="alert">
            <i className="fa-solid fa-triangle-exclamation"></i>
            <span>Select at least 2 stocks to compare.</span>
          </div>
        )}

        {!hasCompared && !loading && !error && (
          <div className="fg-card p-5 text-center border-dashed">
            <i className="fa-solid fa-scale-balanced fs-1 text-muted mb-3"></i>
            <h5 className="fw-bold mb-2">Compare stocks</h5>
            <p className="text-muted mb-0">
              Select at least two stocks to analyze their performance and risk.
            </p>
          </div>
        )}

        {error && (
          <div className="alert alert-danger p-4 text-center mb-4" role="alert">
            <i className="fa-solid fa-triangle-exclamation fs-3 mb-2"></i>
            <h5 className="fw-bold">Comparison Failed</h5>
            <p className="mb-0">{error}</p>
          </div>
        )}

        {hasCompared && !loading && !error && data?.stocks && (
          <div>
            <div className="row g-3 mb-4">
              {data.stocks.map((stock) => (
                <div key={stock.symbol} className="col-md-6 col-lg-3">
                  <StockComparisonCard stock={stock} period={data.period} />
                </div>
              ))}
            </div>

            <PriceComparisonChart stocks={data.stocks} />
            <ComparisonTable stocks={data.stocks} />
          </div>
        )}
      </main>
    </div>
  );
}
