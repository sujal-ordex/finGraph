import { API_BASE_URL } from '../config/api';

const API_URL = `${API_BASE_URL}/api/v1/market-graph`;

const getAuthHeaders = () => {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

export const getMarketGraph = async (period = '1Y', threshold = 0.45, k = 6) => {
  const response = await fetch(
    `${API_URL}?period=${encodeURIComponent(period)}&threshold=${threshold}&k=${k}`,
    { method: 'GET', headers: getAuthHeaders() }
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.message || 'Failed to load NIFTY 50 market graph');
  }
  return response.json();
};

export const getShortestPath = async (from, to, period = '1Y', minCorr = 0.35) => {
  const response = await fetch(
    `${API_URL}/shortest-path?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&period=${encodeURIComponent(period)}&minCorr=${minCorr}`,
    { method: 'GET', headers: getAuthHeaders() }
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.message || 'Failed to calculate shortest path');
  }
  return response.json();
};

export const getRollingMst = async (windowDays = 60, stepDays = 15) => {
  const response = await fetch(
    `${API_URL}/rolling?windowDays=${windowDays}&stepDays=${stepDays}`,
    { method: 'GET', headers: getAuthHeaders() }
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.message || 'Failed to load rolling-window MST');
  }
  return response.json();
};
