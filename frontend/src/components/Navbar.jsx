/**
 * Navigation Bar Component
 */
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../services/authContext';
import './Navbar.css';

export default function Navbar() {
  const { isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <nav className="navbar">
      <div className="navbar-container">
        <Link to="/" className="navbar-brand">
          PTT - Powerful Text Transformer
        </Link>

        <div className="navbar-menu">
          {isAuthenticated ? (
            <>
              <Link to="/" className="navbar-link">
                Transform
              </Link>
              <Link to="/history" className="navbar-link">
                History
              </Link>
              <span className="navbar-user">
                Hello, {user?.username}
              </span>
              <button onClick={handleLogout} className="navbar-btn">
                <span>Logout</span>
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="navbar-link">
                Login
              </Link>
              <Link to="/register" className="navbar-link">
                Register
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
