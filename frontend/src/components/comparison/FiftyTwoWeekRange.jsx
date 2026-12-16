import React from 'react';
import { formatCurrency } from '../../utils/formatters';

export default function FiftyTwoWeekRange({ current, low, high }) {
  if (
    current === undefined ||
    low === undefined ||
    high === undefined ||
    low === null ||
    high === null
  ) {
    return <div className="text-muted small">Data unavailable</div>;
  }

  let percentage = 50;
  if (high > low) {
    percentage = ((current - low) / (high - low)) * 100;
  }
  percentage = Math.max(0, Math.min(100, percentage));

  return (
    <div className="w-100 mt-1">
      <div className="d-flex justify-content-between small text-muted mb-1">
        <span>{formatCurrency(low, 'INR', 0)}</span>
        <span>{formatCurrency(high, 'INR', 0)}</span>
      </div>
      <div className="fg-range-track">
        <div className="fg-range-fill w-100"></div>
        <div className="fg-range-marker" style={{ left: `${percentage}%` }}></div>
      </div>
      <div className="position-relative mt-2" style={{ height: '18px' }}>
        <span
          className="position-absolute small fw-bold translate-middle-x"
          style={{ left: `${percentage}%` }}
        >
          {formatCurrency(current, 'INR', 0)}
        </span>
      </div>
    </div>
  );
}
