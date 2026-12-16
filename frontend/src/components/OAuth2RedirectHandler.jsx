import { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function OAuth2RedirectHandler() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const [error, setError] = useState(null);

  useEffect(() => {
    const searchParams = new URLSearchParams(location.search);
    const token = searchParams.get('token');
    const errorParam = searchParams.get('error');

    if (token) {
      login(token);
      navigate('/explore', { replace: true });
    } else if (errorParam) {
      setError(decodeURIComponent(errorParam));
    } else {
      setError('An unknown error occurred during authentication.');
    }
  }, [location, login, navigate]);

  if (error) {
    return (
      <div className="fg-auth-wrapper">
        <div className="fg-auth-card text-center">
          <div className="mb-3">
            <i className="fa-solid fa-circle-exclamation fs-2 text-danger"></i>
          </div>
          <h4 className="fw-bold text-danger mb-2">Authentication Failed</h4>
          <p className="text-muted small mb-4">{error}</p>
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="btn btn-primary w-100 fw-medium py-2"
          >
            Back to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fg-auth-wrapper">
      <div className="fg-auth-card text-center">
        <div className="spinner-border text-primary mb-3" role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
        <h5 className="fw-semibold mb-1">Authenticating...</h5>
        <p className="text-muted small mb-0">Please wait while we log you in.</p>
      </div>
    </div>
  );
}
