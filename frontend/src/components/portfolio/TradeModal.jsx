import React, { useState } from 'react';
import { X, Activity, AlertCircle, CheckCircle } from 'lucide-react';
import { buyStock, sellStock } from '../../services/portfolio';

const formatPrice = (price) => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
  }).format(price);
};

export default function TradeModal({ 
  isOpen, 
  onClose, 
  type, // 'BUY' or 'SELL'
  stock, 
  portfolioId,
  availableCash,
  ownedQuantity, // relevant for SELL
  onSuccess
}) {
  const [quantity, setQuantity] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  if (!isOpen || !stock) return null;

  const currentPrice = stock.currentPrice;
  const parsedQuantity = parseInt(quantity, 10);
  const isValidQuantity = !isNaN(parsedQuantity) && parsedQuantity > 0;
  
  const estimatedAmount = isValidQuantity ? parsedQuantity * currentPrice : 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isValidQuantity) {
      setError('Enter a valid quantity.');
      return;
    }

    if (type === 'SELL' && parsedQuantity > ownedQuantity) {
      setError(`You can sell a maximum of ${ownedQuantity} shares.`);
      return;
    }

    setLoading(true);
    setError('');
    setSuccessMsg('');

    try {
      const tradeRequest = {
        symbol: stock.symbol,
        quantity: parsedQuantity,
        price: currentPrice
      };

      if (type === 'BUY') {
        await buyStock(portfolioId, tradeRequest);
        setSuccessMsg(`${stock.symbol} bought successfully.`);
      } else {
        await sellStock(portfolioId, tradeRequest);
        setSuccessMsg(`${stock.symbol} sold successfully.`);
      }

      setTimeout(() => {
        onSuccess();
        onClose();
        setQuantity('');
        setSuccessMsg('');
      }, 1500);
      
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-card w-full max-w-md rounded-2xl border border-border shadow-2xl overflow-hidden animate-fade-in relative">
        <div className="flex justify-between items-center p-5 border-b border-border bg-secondary/30">
          <h2 className="text-xl font-bold text-text">
            {type === 'BUY' ? 'Buy' : 'Sell'} {stock.symbol}
          </h2>
          <button onClick={!loading ? onClose : undefined} className="text-text-secondary hover:text-text transition-colors">
            <X size={20} />
          </button>
        </div>

        <div className="p-6">
          {successMsg ? (
            <div className="flex flex-col items-center justify-center py-8 text-green-500">
              <CheckCircle className="h-16 w-16 mb-4" />
              <p className="text-xl font-bold">{successMsg}</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <div className="mb-6 flex justify-between items-center bg-secondary/20 p-4 rounded-xl border border-border">
                <span className="text-text-secondary font-medium">Current Price</span>
                <span className="text-lg font-bold text-text">{formatPrice(currentPrice)}</span>
              </div>

              {type === 'SELL' && (
                <div className="mb-4 flex justify-between items-center">
                  <span className="text-text-secondary font-medium">Owned Quantity</span>
                  <span className="font-bold text-text">{ownedQuantity} shares</span>
                </div>
              )}

              <div className="mb-6">
                <label className="block text-sm font-semibold text-text mb-2">
                  {type === 'BUY' ? 'Quantity to Buy' : 'Quantity to Sell'}
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={quantity}
                  onChange={(e) => {
                    setQuantity(e.target.value);
                    setError('');
                  }}
                  className="w-full bg-background border border-border px-4 py-3 rounded-lg text-text focus:outline-none focus:border-primary transition-colors text-lg"
                  placeholder="0"
                  disabled={loading}
                />
              </div>

              <div className="mb-8 bg-background border border-border p-4 rounded-xl">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-text-secondary">Estimated Amount</span>
                  <span className="font-bold text-text">{formatPrice(estimatedAmount)}</span>
                </div>
                {type === 'BUY' && (
                  <div className="flex justify-between items-center pt-2 border-t border-border mt-2">
                    <span className="text-sm text-text-secondary">Available Cash</span>
                    <span className="text-sm font-medium text-text">{formatPrice(availableCash)}</span>
                  </div>
                )}
              </div>

              {error && (
                <div className="mb-6 bg-red-500/10 border border-red-500/30 text-red-500 rounded-lg p-3 text-sm flex items-start gap-2">
                  <AlertCircle size={16} className="mt-0.5 flex-shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={loading}
                  className="flex-1 py-3 px-4 bg-secondary text-text font-medium rounded-lg hover:bg-secondary/80 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading || !quantity || parsedQuantity <= 0}
                  className={`flex-1 flex justify-center items-center py-3 px-4 font-semibold rounded-lg text-white transition-colors ${
                    loading || !quantity || parsedQuantity <= 0
                      ? 'bg-primary/50 cursor-not-allowed'
                      : type === 'BUY' 
                        ? 'bg-green-600 hover:bg-green-700' 
                        : 'bg-red-600 hover:bg-red-700'
                  }`}
                >
                  {loading ? (
                    <>
                      <Activity className="h-5 w-5 animate-spin mr-2" />
                      Processing...
                    </>
                  ) : (
                    type === 'BUY' ? 'Buy' : 'Sell'
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
