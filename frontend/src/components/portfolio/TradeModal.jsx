import React, { useState } from 'react';
import { buyStock, sellStock } from '../../services/portfolio';
import { formatCurrency } from '../../utils/formatters';

export default function TradeModal({
  isOpen,
  onClose,
  type, // 'BUY' or 'SELL'
  stock,
  portfolioId,
  availableCash,
  ownedQuantity,
  onSuccess,
}) {
  const [quantity, setQuantity] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  if (!isOpen || !stock) return null;

  const currentPrice = stock.currentPrice;
  const parsedQuantity = parseInt(quantity, 10);
  const isValidQuantity = !Number.isNaN(parsedQuantity) && parsedQuantity > 0;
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
      // Server authoritatively resolves latest EOD price from MySQL
      const tradeRequest = {
        symbol: stock.symbol,
        quantity: parsedQuantity,
      };

      if (type === 'BUY') {
        await buyStock(portfolioId, tradeRequest);
        setSuccessMsg(`${stock.symbol} bought successfully at EOD close.`);
      } else {
        await sellStock(portfolioId, tradeRequest);
        setSuccessMsg(`${stock.symbol} sold successfully at EOD close.`);
      }

      setTimeout(() => {
        onSuccess();
        onClose();
        setQuantity('');
        setSuccessMsg('');
      }, 1200);
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="modal d-block"
      tabIndex="-1"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.45)' }}
      role="dialog"
      aria-modal="true"
    >
      <div className="modal-dialog modal-dialog-centered">
        <div className="modal-content">
          <div className="modal-header">
            <h5 className="modal-title fw-bold">
              {type === 'BUY' ? 'Buy' : 'Sell'} {stock.symbol}
            </h5>
            <button
              type="button"
              className="btn-close"
              onClick={!loading ? onClose : undefined}
              aria-label="Close"
            ></button>
          </div>

          <div className="modal-body">
            {successMsg ? (
              <div className="text-center py-4 text-success">
                <i className="fa-solid fa-circle-check fs-1 mb-3"></i>
                <p className="fs-5 fw-bold mb-0">{successMsg}</p>
              </div>
            ) : (
              <form onSubmit={handleSubmit}>
                <div className="d-flex justify-content-between align-items-center bg-light border rounded p-3 mb-3">
                  <div>
                    <div className="text-muted fw-medium">Latest EOD Close</div>
                    <div className="small text-muted">Server-enforced execution price</div>
                  </div>
                  <span className="fs-5 fw-bold">{formatCurrency(currentPrice)}</span>
                </div>

                {type === 'SELL' && (
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <span className="text-muted fw-medium">Owned Quantity</span>
                    <span className="fw-bold">{ownedQuantity} shares</span>
                  </div>
                )}

                <div className="mb-3">
                  <label className="form-label fw-semibold">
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
                    className="form-control form-control-lg"
                    placeholder="0"
                    disabled={loading}
                  />
                </div>

                <div className="bg-light border rounded p-3 mb-3">
                  <div className="d-flex justify-content-between align-items-center">
                    <span className="text-muted">Estimated Amount</span>
                    <span className="fw-bold">{formatCurrency(estimatedAmount)}</span>
                  </div>
                  {type === 'BUY' && (
                    <div className="d-flex justify-content-between align-items-center pt-2 mt-2 border-top">
                      <span className="small text-muted">Available Cash</span>
                      <span className="small fw-semibold">{formatCurrency(availableCash)}</span>
                    </div>
                  )}
                </div>

                {error && (
                  <div className="alert alert-danger d-flex align-items-center gap-2 py-2 small" role="alert">
                    <i className="fa-solid fa-circle-exclamation"></i>
                    <span>{error}</span>
                  </div>
                )}

                <div className="d-flex justify-content-end gap-2 pt-2">
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={onClose}
                    disabled={loading}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className={`btn ${type === 'BUY' ? 'btn-success' : 'btn-danger'}`}
                    disabled={loading || !isValidQuantity}
                  >
                    {loading ? 'Processing...' : type === 'BUY' ? 'Confirm Buy' : 'Confirm Sell'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
