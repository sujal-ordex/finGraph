import React, { useState, useEffect } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';
import { getStockHistory } from '../../services/stocks';
import { Activity } from 'lucide-react';

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444'];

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

        // Merge histories by date and calculate percentage change
        const dateMap = {};
        const basePrices = {};
        
        histories.forEach(h => {
          if (h.data.length > 0) {
            // Assume data is sorted by date ascending, or sort it first
            const sortedData = [...h.data].sort((a, b) => new Date(a.date) - new Date(b.date));
            basePrices[h.symbol] = sortedData[0].close;
            
            sortedData.forEach(point => {
              if (!dateMap[point.date]) {
                dateMap[point.date] = { date: point.date };
              }
              const pctChange = ((point.close - basePrices[h.symbol]) / basePrices[h.symbol]) * 100;
              dateMap[point.date][h.symbol] = pctChange;
            });
          }
        });

        // Convert to sorted array
        const merged = Object.values(dateMap).sort((a, b) => new Date(a.date) - new Date(b.date));
        
        setChartData(merged);
      } catch (err) {
        if (isMounted) {
          console.error("Failed to load historical data:", err);
          setError("Failed to load historical chart data.");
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
      <div className="h-96 w-full flex items-center justify-center bg-card rounded-xl border border-border">
        <Activity className="h-8 w-8 text-primary animate-spin" />
      </div>
    );
  }

  if (error || chartData.length === 0) {
    return (
      <div className="h-96 w-full flex items-center justify-center bg-card rounded-xl border border-border text-text-secondary">
        {error || "Historical price data unavailable"}
      </div>
    );
  }

  const formatXAxis = (tickItem) => {
    const date = new Date(tickItem);
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };

  return (
    <div className="h-96 w-full bg-card rounded-xl border border-border p-4">
      <h3 className="text-lg font-bold text-text mb-4">Price History</h3>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={chartData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#374151" vertical={false} />
          <XAxis 
            dataKey="date" 
            tickFormatter={formatXAxis}
            stroke="#9ca3af"
            tick={{ fill: '#9ca3af' }}
          />
          <YAxis 
            domain={['auto', 'auto']}
            stroke="#9ca3af"
            tick={{ fill: '#9ca3af' }}
            tickFormatter={(val) => `${val.toFixed(0)}%`}
          />
          <Tooltip 
            contentStyle={{ backgroundColor: '#1f2937', borderColor: '#374151', color: '#f3f4f6' }}
            itemStyle={{ color: '#f3f4f6' }}
            labelFormatter={(label) => new Date(label).toLocaleDateString()}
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
  );
}
