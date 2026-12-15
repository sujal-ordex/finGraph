import React from 'react';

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

export default function ComparisonTable({ stocks }) {
  if (!stocks || stocks.length === 0) return null;

  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden mb-8">
      <div className="px-6 py-4 border-b border-border">
        <h2 className="text-xl font-bold text-text">Detailed Comparison</h2>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[600px]">
          <thead>
            <tr className="bg-secondary/50">
              <th className="p-4 font-medium text-text-secondary border-b border-border w-1/4">Metric</th>
              {stocks.map(s => (
                <th key={s.symbol} className="p-4 font-bold text-text border-b border-border">{s.symbol}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            <tr>
              <td className="p-4 text-text font-medium bg-secondary/20">Current Price</td>
              {stocks.map(s => <td key={s.symbol} className="p-4 text-text">{formatPrice(s.currentPrice)}</td>)}
            </tr>
            <tr>
              <td className="p-4 text-text font-medium bg-secondary/20">Period Return</td>
              {stocks.map(s => (
                <td key={s.symbol} className={`p-4 font-medium ${s.periodReturn >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                  {formatPercent(s.periodReturn)}
                </td>
              ))}
            </tr>
            <tr>
              <td className="p-4 text-text font-medium bg-secondary/20">Volatility</td>
              {stocks.map(s => <td key={s.symbol} className="p-4 text-text">{formatPercent(s.volatility)}</td>)}
            </tr>
            <tr>
              <td className="p-4 text-text font-medium bg-secondary/20">Max Drawdown</td>
              {stocks.map(s => (
                <td key={s.symbol} className="p-4 text-red-500 font-medium">
                  {formatPercent(s.maxDrawdown)}
                </td>
              ))}
            </tr>
            <tr>
              <td className="p-4 text-text font-medium bg-secondary/20">52W High</td>
              {stocks.map(s => <td key={s.symbol} className="p-4 text-text">{formatPrice(s.high52Week)}</td>)}
            </tr>
            <tr>
              <td className="p-4 text-text font-medium bg-secondary/20">52W Low</td>
              {stocks.map(s => <td key={s.symbol} className="p-4 text-text">{formatPrice(s.low52Week)}</td>)}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
