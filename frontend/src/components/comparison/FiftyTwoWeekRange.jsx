import React from 'react';

export default function FiftyTwoWeekRange({ current, low, high }) {
  if (current === undefined || low === undefined || high === undefined || low === null || high === null) {
    return <div className="text-text-secondary text-sm">Data unavailable</div>;
  }

  // Handle case where high == low to prevent division by zero
  let percentage = 50;
  if (high > low) {
    percentage = ((current - low) / (high - low)) * 100;
  }
  
  // Clamp percentage between 0 and 100 for UI safety
  percentage = Math.max(0, Math.min(100, percentage));

  const formatPrice = (val) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(val);

  return (
    <div className="w-full mt-2">
      <div className="flex justify-between text-xs text-text-secondary mb-1">
        <span>{formatPrice(low)}</span>
        <span>{formatPrice(high)}</span>
      </div>
      <div className="relative h-1.5 w-full bg-secondary rounded-full overflow-hidden">
        <div 
          className="absolute h-full bg-gradient-to-r from-red-500 via-yellow-500 to-green-500" 
          style={{ width: '100%' }}
        ></div>
      </div>
      <div className="relative w-full h-4 mt-1">
        <div 
          className="absolute transform -translate-x-1/2 flex flex-col items-center"
          style={{ left: `${percentage}%` }}
        >
          <div className="w-2 h-2 bg-text rounded-full -mt-2.5 border-2 border-background"></div>
          <span className="text-xs font-bold text-text mt-1">{formatPrice(current)}</span>
        </div>
      </div>
    </div>
  );
}
