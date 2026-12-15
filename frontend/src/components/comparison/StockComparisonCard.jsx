import React from 'react';
import { TrendingUp, TrendingDown, X } from 'lucide-react';
import FiftyTwoWeekRange from './FiftyTwoWeekRange';
import { useCompare } from '../../context/CompareContext';

const formatPrice = (price) => {
  if (price === undefined || price === null) return '--';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(price);
};

const formatPercent = (val) => {
  if (val === undefined || val === null) return '--';
  return `${val > 0 ? '+' : ''}${val.toFixed(2)}%`;
};

export default function StockComparisonCard({ stock, period }) {
  const { removeFromCompare } = useCompare();
  const isPositive = stock.periodReturn >= 0;

  return (
    <div className="bg-card border border-border rounded-xl p-5 relative group hover:border-primary/50 transition-colors">
      <button 
        onClick={() => removeFromCompare(stock.symbol)} 
        className="absolute top-3 right-3 text-text-secondary hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
        title="Remove"
      >
        <X size={18} />
      </button>
      
      <div className="mb-4 pr-6">
        <h3 className="text-xl font-bold text-text truncate">{stock.symbol}</h3>
        <p className="text-sm text-text-secondary truncate">{stock.name}</p>
      </div>

      <div className="mb-4">
        <div className="text-2xl font-bold text-text">{formatPrice(stock.currentPrice)}</div>
        <div className={`flex items-center gap-1 font-medium ${isPositive ? 'text-green-500' : 'text-red-500'}`}>
          {isPositive ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
          <span>{formatPercent(stock.periodReturn)}</span>
          <span className="text-xs text-text-secondary font-normal ml-1">({period})</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-5 pb-5 border-b border-border">
        <div>
          <div className="text-xs text-text-secondary mb-1">Volatility</div>
          <div className="font-semibold text-text">{formatPercent(stock.volatility)}</div>
        </div>
        <div>
          <div className="text-xs text-text-secondary mb-1">Max Drawdown</div>
          <div className="font-semibold text-red-500">{formatPercent(stock.maxDrawdown)}</div>
        </div>
      </div>

      <div>
        <div className="text-xs text-text-secondary mb-2">52-Week Range</div>
        <FiftyTwoWeekRange 
          current={stock.currentPrice}
          low={stock.low52Week}
          high={stock.high52Week}
        />
      </div>
    </div>
  );
}
