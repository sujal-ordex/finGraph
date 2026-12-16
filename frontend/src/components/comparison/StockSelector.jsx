import React, { useState, useEffect, useRef } from 'react';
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
          .then((data) => {
            setResults(data);
            setIsOpen(true);
          })
          .catch((err) => console.error('Search failed:', err))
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
    <div style={{ maxWidth: '600px' }}>
      <div className="position-relative" ref={dropdownRef}>
        <div className="input-group">
          <span className="input-group-text bg-white text-muted">
            <i className="fa-solid fa-magnifying-glass"></i>
          </span>
          <input
            type="text"
            className="form-control"
            placeholder="Search stocks to compare..."
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            onFocus={() => {
              if (results.length > 0) setIsOpen(true);
            }}
            disabled={compareList.length >= 4}
          />
        </div>

        {isOpen && results.length > 0 && (
          <div
            className="list-group position-absolute w-100 mt-1 shadow-sm overflow-auto"
            style={{ zIndex: 1030, maxHeight: '240px' }}
          >
            {results.map((stock) => (
              <button
                key={stock.symbol}
                type="button"
                onClick={() => handleSelect(stock.symbol)}
                className="list-group-item list-group-item-action d-flex justify-content-between align-items-center"
              >
                <div className="text-start">
                  <div className="fw-bold">{stock.symbol}</div>
                  <div className="small text-muted text-truncate">{stock.companyName}</div>
                </div>
                <i className="fa-solid fa-plus text-primary-brand"></i>
              </button>
            ))}
          </div>
        )}

        {isSearching && (
          <div
            className="position-absolute w-100 mt-1 bg-white border rounded p-3 text-center text-muted small shadow-sm"
            style={{ zIndex: 1030 }}
          >
            Searching...
          </div>
        )}

        {isOpen && !isSearching && keyword.trim().length > 0 && results.length === 0 && (
          <div
            className="position-absolute w-100 mt-1 bg-white border rounded p-3 text-center text-muted small shadow-sm"
            style={{ zIndex: 1030 }}
          >
            No stocks found.
          </div>
        )}
      </div>

      {compareList.length > 0 && (
        <div className="d-flex flex-wrap gap-2 mt-3">
          {compareList.map((sym) => (
            <span
              key={sym}
              className="badge bg-light text-dark border d-inline-flex align-items-center gap-2 px-3 py-2 fw-semibold"
            >
              {sym}
              <button
                type="button"
                onClick={() => removeFromCompare(sym)}
                className="btn btn-link btn-sm text-muted p-0"
                aria-label={`Remove ${sym}`}
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            </span>
          ))}
        </div>
      )}

      {compareList.length >= 4 && (
        <div className="text-warning small mt-2 d-flex align-items-center gap-1">
          <i className="fa-solid fa-triangle-exclamation"></i>
          <span>Maximum of 4 stocks allowed.</span>
        </div>
      )}
    </div>
  );
}
