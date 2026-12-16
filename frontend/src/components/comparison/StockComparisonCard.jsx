import React from 'react';
import FiftyTwoWeekRange from './FiftyTwoWeekRange';
import { useCompare } from '../../context/CompareContext';
import { formatCurrency, formatPercent } from '../../utils/formatters';

export default function StockComparisonCard({ stock, period }) {
  const { removeFromCompare } = useCompare();
  const isPositive = stock.periodReturn >= 0;

  return (
    <div className="fg-card p-3 h-100 position-relative">
      <button
        type="button"
        onClick={() => removeFromCompare(stock.symbol)}
        className="btn btn-link btn-sm text-muted position-absolute top-0 end-0 mt-2 me-2 p-1"
        title="Remove"
        aria-label={`Remove ${stock.symbol}`}
      >
        <i className="fa-solid fa-xmark"></i>
      </button>

      <div className="mb-3 pe-4">
        <h5 className="fw-bold mb-0 text-truncate">{stock.symbol}</h5>
        <p className="small text-muted mb-0 text-truncate">{stock.name}</p>
      </div>

      <div className="mb-3">
        <div className="fs-4 fw-bold">{formatCurrency(stock.currentPrice)}</div>
        <div className={`small fw-medium d-flex align-items-center gap-1 ${isPositive ? 'fg-gain' : 'fg-loss'}`}>
          <i className={`fa-solid ${isPositive ? 'fa-arrow-trend-up' : 'fa-arrow-trend-down'}`}></i>
          <span>{formatPercent(stock.periodReturn)}</span>
          <span className="text-muted fw-normal ms-1">({period})</span>
        </div>
      </div>

      <div className="row g-2 pb-3 mb-3 border-bottom">
        <div className="col-6">
          <div className="small text-muted">Volatility</div>
          <div className="fw-semibold">{formatPercent(stock.volatility)}</div>
        </div>
        <div className="col-6">
          <div className="small text-muted">Max Drawdown</div>
          <div className="fw-semibold fg-loss">{formatPercent(stock.maxDrawdown)}</div>
        </div>
      </div>

      <div>
        <div className="small text-muted mb-1">52-Week Range</div>
        <FiftyTwoWeekRange
          current={stock.currentPrice}
          low={stock.low52Week}
          high={stock.high52Week}
        />
      </div>
    </div>
  );
}
