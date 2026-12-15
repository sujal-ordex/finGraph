import React, { createContext, useState, useContext } from 'react';

const CompareContext = createContext();

export const CompareProvider = ({ children }) => {
  const [compareList, setCompareList] = useState([]);

  const addToCompare = (symbol) => {
    if (compareList.includes(symbol)) return { success: false, message: 'Already in compare list' };
    if (compareList.length >= 4) return { success: false, message: 'You can compare up to 4 stocks.' };
    
    setCompareList([...compareList, symbol]);
    return { success: true, message: 'Added to Compare' };
  };

  const removeFromCompare = (symbol) => {
    setCompareList(compareList.filter(s => s !== symbol));
  };

  const clearCompare = () => {
    setCompareList([]);
  };

  return (
    <CompareContext.Provider value={{ compareList, addToCompare, removeFromCompare, clearCompare }}>
      {children}
    </CompareContext.Provider>
  );
};

export const useCompare = () => {
  return useContext(CompareContext);
};
