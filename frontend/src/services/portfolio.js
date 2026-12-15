import { API_BASE_URL } from '../config/api';

const API_URL = `${API_BASE_URL}/api/portfolios`;

const getAuthHeaders = () => {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {})
  };
};

export const getPortfolios = async () => {
  const response = await fetch(API_URL, {
    method: 'GET',
    headers: getAuthHeaders(),
  });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to fetch portfolios');
  }
  return response.json();
};

export const createPortfolio = async (name) => {
  const response = await fetch(API_URL, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ name, initialCash: 100000 })
  });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to create portfolio');
  }
  return response.json();
};

export const getPortfolio = async (id) => {
  const response = await fetch(`${API_URL}/${id}`, {
    method: 'GET',
    headers: getAuthHeaders(),
  });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to fetch portfolio');
  }
  return response.json();
};

export const getTransactions = async (id) => {
  const response = await fetch(`${API_URL}/${id}/transactions`, {
    method: 'GET',
    headers: getAuthHeaders(),
  });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to fetch transactions');
  }
  return response.json();
};

export const buyStock = async (portfolioId, tradeRequest) => {
  const response = await fetch(`${API_URL}/${portfolioId}/buy`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(tradeRequest)
  });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to execute buy order');
  }
};

export const sellStock = async (portfolioId, tradeRequest) => {
  const response = await fetch(`${API_URL}/${portfolioId}/sell`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(tradeRequest)
  });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to execute sell order');
  }
};

export const getRiskAnalysis = async (portfolioId, period = '1Y') => {
  const response = await fetch(`${API_URL}/${portfolioId}/risk-analysis?period=${period}`, {
    method: 'GET',
    headers: getAuthHeaders(),
  });
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error('Unauthorized access');
    }
    if (response.status === 404) {
      throw new Error('Portfolio not found');
    }
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || 'Unable to load risk analysis. Please try again.');
  }
  return response.json();
};

export const getFinGraphAnalysis = async (portfolioId, period = '1Y', correlationThreshold = 0.70) => {
  const response = await fetch(`${API_BASE_URL}/api/v1/portfolios/${portfolioId}/fingraph?period=${period}&correlationThreshold=${correlationThreshold}`, {
    method: 'GET',
    headers: getAuthHeaders(),
  });
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error('Unauthorized access');
    }
    if (response.status === 404) {
      throw new Error('Portfolio not found');
    }
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || 'Unable to load FinGraph analysis. Please try again.');
  }
  return response.json();
};
