import { useNavigate, useLocation } from 'react-router-dom';
import { useCompare } from '../context/CompareContext';

export default function CompareBasket() {
  const { compareList, removeFromCompare } = useCompare();
  const navigate = useNavigate();
  const location = useLocation();

  if (compareList.length === 0 || location.pathname === '/compare') {
    return null;
  }

  return (
    <div className="fg-compare-basket p-3">
      <div className="d-flex justify-content-between align-items-center mb-2">
        <h6 className="mb-0 fw-bold">Compare ({compareList.length}/4)</h6>
      </div>

      <div className="d-flex flex-column gap-2 mb-3">
        {compareList.map((symbol) => (
          <div
            key={symbol}
            className="d-flex justify-content-between align-items-center bg-light border rounded px-2 py-1"
          >
            <span className="fw-semibold small">{symbol}</span>
            <button
              type="button"
              onClick={() => removeFromCompare(symbol)}
              className="btn btn-link btn-sm text-muted p-0"
              aria-label={`Remove ${symbol}`}
            >
              <i className="fa-solid fa-xmark"></i>
            </button>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={() => {
          if (compareList.length >= 2) navigate('/compare');
        }}
        disabled={compareList.length < 2}
        className="btn btn-primary btn-sm w-100 fw-medium"
      >
        {compareList.length < 2
          ? 'Select at least 2 stocks'
          : `Compare ${compareList.length} Stocks`}
      </button>
    </div>
  );
}
