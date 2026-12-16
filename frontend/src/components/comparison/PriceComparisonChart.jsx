import React, { useState, useEffect } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { getStockHistory } from '../../services/stocks';

const COLORS = ['#387ed1', '#16a34a', '#d97706', '#dc3545'];

export default function PriceComparisonChart({ stocks }) {
  const [chartData, setChartData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!stocks || stocks.length === 0) return;

    let isMounted = true;
    setLoading(true);
    setError(null);

    const fetchAllHistory = async () => {
      try {
        const histories = await Promise.all(
          stocks.map(async (stock, index) => {
            const data = await getStockHistory(stock.symbol);
            return { symbol: stock.symbol, data, color: COLORS[index % COLORS.length] };
          })
        );

        if (!isMounted) return;

        const dateMap = {};
        const basePrices = {};

        histories.forEach((h) => {
          if (h.data.length > 0) {
            const sortedData = [...h.data].sort(
              (a, b) => new Date(a.date) - new Date(b.date)
            );
            basePrices[h.symbol] = sortedData[0].close;

            sortedData.forEach((point) => {
              if (!dateMap[point.date]) {
                dateMap[point.date] = { date: point.date };
              }
              const pctChange =
                ((point.close - basePrices[h.symbol]) / basePrices[h.symbol]) * 100;
              dateMap[point.date][h.symbol] = pctChange;
            });
          }
        });

        const merged = Object.values(dateMap).sort(
          (a, b) => new Date(a.date) - new Date(b.date)
        );
        setChartData(merged);
      } catch (err) {
        if (isMounted) {
          console.error('Failed to load historical data:', err);
          setError('Failed to load historical chart data.');
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchAllHistory();
    return () => {
      isMounted = false;
    };
  }, [stocks]);

  if (loading) {
    return (
      <div className="fg-card d-flex align-items-center justify-content-center mb-4" style={{ height: '380px' }}>
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">Loading chart...</span>
        </div>
      </div>
    );
  }

  if (error || chartData.length === 0) {
    return (
      <div className="fg-card d-flex align-items-center justify-content-center text-muted mb-4" style={{ height: '380px' }}>
        {error || 'Historical price data unavailable'}
      </div>
    );
  }

  const formatXAxis = (tickItem) => {
    const date = new Date(tickItem);
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };

  return (
    <div className="fg-card p-4 mb-4">
      <h5 className="fw-bold mb-3">Price History (% Change)</h5>
      <div style={{ width: '100%', height: '320px' }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
            <XAxis
              dataKey="date"
              tickFormatter={formatXAxis}
              stroke="#6c757d"
              tick={{ fill: '#6c757d', fontSize: 12 }}
            />
            <YAxis
              domain={['auto', 'auto']}
              stroke="#6c757d"
              tick={{ fill: '#6c757d', fontSize: 12 }}
              tickFormatter={(val) => `${val.toFixed(0)}%`}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: '#ffffff',
                borderColor: '#e2e5e9',
                color: '#212529',
              }}
              labelFormatter={(label) => new Date(label).toLocaleDateString()}
              formatter={(value) => [`${Number(value).toFixed(2)}%`]}
            />
            <Legend />
            {stocks.map((stock, idx) => (
              <Line
                key={stock.symbol}
                type="monotone"
                dataKey={stock.symbol}
                stroke={COLORS[idx % COLORS.length]}
                dot={false}
                strokeWidth={2}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
