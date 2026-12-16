import React from 'react';
import { formatCurrency, formatPercent } from '../../utils/formatters';

export default function ComparisonTable({ stocks }) {
  if (!stocks || stocks.length === 0) return null;

  return (
    <div className="fg-card overflow-hidden mb-4">
      <div className="px-4 py-3 border-bottom bg-white">
        <h5 className="fw-bold mb-0">Detailed Comparison</h5>
      </div>
      <div className="table-responsive">
        <table className="table fg-table mb-0">
          <thead>
            <tr>
              <th style={{ width: '25%' }}>Metric</th>
              {stocks.map((s) => (
                <th key={s.symbol}>{s.symbol}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="fw-medium bg-light">Current Price</td>
              {stocks.map((s) => (
                <td key={s.symbol}>{formatCurrency(s.currentPrice)}</td>
              ))}
            </tr>
            <tr>
              <td className="fw-medium bg-light">Period Return</td>
              {stocks.map((s) => (
                <td
                  key={s.symbol}
                  className={`fw-medium ${s.periodReturn >= 0 ? 'fg-gain' : 'fg-loss'}`}
                >
                  {formatPercent(s.periodReturn)}
                </td>
              ))}
            </tr>
            <tr>
              <td className="fw-medium bg-light">Volatility</td>
              {stocks.map((s) => (
                <td key={s.symbol}>{formatPercent(s.volatility)}</td>
              ))}
            </tr>
            <tr>
              <td className="fw-medium bg-light">Max Drawdown</td>
              {stocks.map((s) => (
                <td key={s.symbol} className="fg-loss fw-medium">
                  {formatPercent(s.maxDrawdown)}
                </td>
              ))}
            </tr>
            <tr>
              <td className="fw-medium bg-light">52W High</td>
              {stocks.map((s) => (
                <td key={s.symbol}>{formatCurrency(s.high52Week)}</td>
              ))}
            </tr>
            <tr>
              <td className="fw-medium bg-light">52W Low</td>
              {stocks.map((s) => (
                <td key={s.symbol}>{formatCurrency(s.low52Week)}</td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
