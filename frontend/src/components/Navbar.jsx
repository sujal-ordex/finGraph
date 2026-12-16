import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { logout } = useAuth();
  const location = useLocation();

  const isActive = (path) => location.pathname.startsWith(path);

  return (
    <nav className="navbar navbar-expand-lg fg-navbar sticky-top">
      <div className="container">
        <Link to="/explore" className="navbar-brand d-flex align-items-center gap-2 fw-bold text-dark">
          <i className="fa-solid fa-chart-line text-primary-brand"></i>
          <span>FinGraph</span>
          <span className="badge bg-light text-secondary border fw-normal" style={{ fontSize: '0.68rem' }}>
            NIFTY 50 EOD
          </span>
        </Link>

        <button
          className="navbar-toggler"
          type="button"
          data-bs-toggle="collapse"
          data-bs-target="#mainNavbar"
          aria-controls="mainNavbar"
          aria-expanded="false"
          aria-label="Toggle navigation"
        >
          <span className="navbar-toggler-icon"></span>
        </button>

        <div className="collapse navbar-collapse" id="mainNavbar">
          <ul className="navbar-nav ms-auto align-items-lg-center gap-lg-2">
            <li className="nav-item">
              <Link
                to="/explore"
                className={`nav-link ${isActive('/explore') || isActive('/stocks') ? 'active' : ''}`}
              >
                <i className="fa-solid fa-magnifying-glass me-1"></i> Explore
              </Link>
            </li>
            <li className="nav-item">
              <Link
                to="/market-graph"
                className={`nav-link ${isActive('/market-graph') ? 'active' : ''}`}
              >
                <i className="fa-solid fa-circle-nodes me-1"></i> Market Graph
              </Link>
            </li>
            <li className="nav-item">
              <Link
                to="/compare"
                className={`nav-link ${isActive('/compare') ? 'active' : ''}`}
              >
                <i className="fa-solid fa-scale-balanced me-1"></i> Compare
              </Link>
            </li>
            <li className="nav-item">
              <Link
                to="/portfolio"
                className={`nav-link ${isActive('/portfolio') ? 'active' : ''}`}
              >
                <i className="fa-solid fa-briefcase me-1"></i> Portfolio
              </Link>
            </li>
            <li className="nav-item">
              <Link
                to="/dashboard"
                className={`nav-link ${isActive('/dashboard') ? 'active' : ''}`}
              >
                <i className="fa-solid fa-gauge me-1"></i> Dashboard
              </Link>
            </li>
            <li className="nav-item">
              <Link
                to="/profile"
                className={`nav-link ${isActive('/profile') ? 'active' : ''}`}
              >
                <i className="fa-regular fa-user me-1"></i> Profile
              </Link>
            </li>
            <li className="nav-item ms-lg-2 mt-2 mt-lg-0">
              <button
                type="button"
                onClick={logout}
                className="btn btn-outline-secondary btn-sm d-flex align-items-center gap-2"
              >
                <i className="fa-solid fa-right-from-bracket"></i>
                <span>Logout</span>
              </button>
            </li>
          </ul>
        </div>
      </div>
    </nav>
  );
}
