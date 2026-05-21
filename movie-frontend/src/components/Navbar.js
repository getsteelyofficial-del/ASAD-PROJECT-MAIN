import React from 'react';
import { Link, useNavigate } from 'react-router-dom';

function Navbar() {
  const navigate = useNavigate();
  const token = localStorage.getItem('token');
  const username = localStorage.getItem('username');

  const handleLogout = () => {
    localStorage.clear();
    navigate('/login');
  };

  return (
    <nav className="navbar navbar-expand-lg navbar-dark bg-dark px-4 shadow">
      <Link className="navbar-brand fw-bold text-warning" to="/">🎬 IMDB Clone</Link>
      <div className="ms-auto d-flex align-items-center">
        {token ? (
          <>
            <span className="text-light me-3">Welcome, <strong>{username}</strong></span>
            <button className="btn btn-outline-danger btn-sm" onClick={handleLogout}>Logout</button>
          </>
        ) : (
          <>
            <Link className="btn btn-outline-light btn-sm me-2" to="/login">Login</Link>
            <Link className="btn btn-warning btn-sm" to="/register">Register</Link>
          </>
        )}
      </div>
    </nav>
  );
}

export default Navbar;