import React, { useState, useEffect, useRef } from 'react';
import { Search, Plus, X, AlertCircle } from 'lucide-react';
import { searchStocks } from '../../services/stocks';
import { useCompare } from '../../context/CompareContext';

export default function StockSelector() {
  const { compareList, addToCompare, removeFromCompare } = useCompare();
  const [keyword, setKeyword] = useState('');
  const [results, setResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      if (keyword.trim().length > 0) {
        setIsSearching(true);
        searchStocks(keyword)
          .then(data => {
            setResults(data);
            setIsOpen(true);
          })
          .catch(err => console.error("Search failed:", err))
          .finally(() => setIsSearching(false));
      } else {
        setResults([]);
        setIsOpen(false);
      }
    }, 300);

    return () => clearTimeout(delayDebounceFn);
  }, [keyword]);

  const handleSelect = (symbol) => {
    const res = addToCompare(symbol);
    if (!res.success) {
      alert(res.message);
    }
    setKeyword('');
    setIsOpen(false);
  };

  return (
    <div className="w-full max-w-2xl">
      <div className="relative" ref={dropdownRef}>
        <div className="relative flex items-center bg-card border border-border rounded-xl focus-within:border-primary transition-colors overflow-hidden">
          <Search className="h-5 w-5 text-text-secondary ml-4" />
          <input
            type="text"
            className="w-full bg-transparent border-none px-4 py-3 text-text placeholder-text-secondary focus:outline-none"
            placeholder="Search stocks to compare..."
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            onFocus={() => { if (results.length > 0) setIsOpen(true); }}
            disabled={compareList.length >= 4}
          />
        </div>

        {isOpen && results.length > 0 && (
          <div className="absolute z-10 w-full mt-2 bg-card border border-border rounded-xl shadow-xl max-h-60 overflow-y-auto">
            {results.map((stock) => (
              <div
                key={stock.symbol}
                onClick={() => handleSelect(stock.symbol)}
                className="flex items-center justify-between px-4 py-3 hover:bg-secondary cursor-pointer border-b border-border last:border-b-0"
              >
                <div>
                  <div className="font-bold text-text">{stock.symbol}</div>
                  <div className="text-sm text-text-secondary truncate">{stock.companyName}</div>
                </div>
                <button className="text-primary hover:text-primary/80">
                  <Plus size={20} />
                </button>
              </div>
            ))}
          </div>
        )}
        
        {isSearching && (
          <div className="absolute z-10 w-full mt-2 bg-card border border-border rounded-xl shadow-xl p-4 text-center text-text-secondary">
            Searching...
          </div>
        )}

        {isOpen && !isSearching && keyword.trim().length > 0 && results.length === 0 && (
          <div className="absolute z-10 w-full mt-2 bg-card border border-border rounded-xl shadow-xl p-4 text-center text-text-secondary">
            No stocks found.
          </div>
        )}
      </div>

      {compareList.length > 0 && (
        <div className="flex flex-wrap gap-3 mt-4">
          {compareList.map(sym => (
            <div key={sym} className="flex items-center gap-2 bg-secondary border border-border px-4 py-2 rounded-lg shadow-sm">
              <span className="font-bold text-text">{sym}</span>
              <button onClick={() => removeFromCompare(sym)} className="text-text-secondary hover:text-red-500 transition-colors">
                <X size={16} />
              </button>
            </div>
          ))}
        </div>
      )}
      
      {compareList.length >= 4 && (
        <div className="flex items-center gap-2 text-yellow-500 mt-2 text-sm">
          <AlertCircle size={16} />
          <span>Maximum of 4 stocks allowed.</span>
        </div>
      )}
    </div>
  );
}
