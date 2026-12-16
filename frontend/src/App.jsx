import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CompareProvider } from './context/CompareContext';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Dashboard from './pages/Dashboard';
import Profile from './pages/Profile';
import ProtectedRoute from './components/ProtectedRoute';
import OAuth2RedirectHandler from './components/OAuth2RedirectHandler';
import StockResearch from './pages/StockResearch';
import StockDetail from './pages/StockDetail';
import StockCompare from './pages/StockCompare';
import CompareBasket from './components/CompareBasket';
import Portfolio from './pages/Portfolio';
import RiskAnalysis from './pages/RiskAnalysis';
import FinGraphAnalysis from './pages/FinGraphAnalysis';
import MarketGraph from './pages/MarketGraph';

function App() {
  return (
    <AuthProvider>
      <CompareProvider>
        <Router>
          <Routes>
            <Route path="/" element={<Navigate to="/login" replace />} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/oauth2/redirect" element={<OAuth2RedirectHandler />} />

            <Route element={<ProtectedRoute />}>
              <Route path="/explore" element={<StockResearch />} />
              <Route path="/market-graph" element={<MarketGraph />} />
              <Route path="/stocks/:symbol" element={<StockDetail />} />
              <Route path="/compare" element={<StockCompare />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/portfolio" element={<Portfolio />} />
              <Route path="/portfolio/:portfolioId/risk" element={<RiskAnalysis />} />
              <Route path="/portfolio/:portfolioId/fingraph" element={<FinGraphAnalysis />} />
            </Route>
          </Routes>
          <CompareBasket />
        </Router>
      </CompareProvider>
    </AuthProvider>
  );
}

export default App;
