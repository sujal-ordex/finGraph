import { useCompare } from '../context/CompareContext';
import { X } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';

export default function CompareBasket() {
  const { compareList, removeFromCompare } = useCompare();
  const navigate = useNavigate();
  const location = useLocation();

  if (compareList.length === 0) return null;
  
  // Optionally, hide the basket if we're already on the compare page
  if (location.pathname === '/compare') return null;

  return (
    <div className="fixed bottom-6 right-6 bg-card border border-border shadow-2xl rounded-xl p-4 w-72 z-50">
      <h3 className="text-text font-bold mb-3 flex items-center justify-between">
        Compare ({compareList.length}/4)
      </h3>
      <div className="space-y-2 mb-4">
        {compareList.map(sym => (
          <div key={sym} className="flex justify-between items-center bg-background px-3 py-2 rounded border border-border">
            <span className="font-medium text-text">{sym}</span>
            <button onClick={() => removeFromCompare(sym)} className="text-text-secondary hover:text-red-500">
              <X size={16} />
            </button>
          </div>
        ))}
      </div>
      <button 
        onClick={() => {
          if (compareList.length >= 2) navigate('/compare');
        }}
        disabled={compareList.length < 2}
        className="w-full bg-primary hover:bg-primary/90 disabled:bg-primary/50 text-white py-2 rounded-lg font-medium transition-colors"
      >
        {compareList.length < 2 ? 'Select at least 2 stocks' : `Compare ${compareList.length} Stocks`}
      </button>
    </div>
  );
}
