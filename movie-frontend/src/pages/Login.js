import React, { useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';

function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await axios.post(`${(process.env.REACT_APP_API_URL ?? 'http://localhost:5000')}/api/auth/login`, { email, password });
      localStorage.setItem('token', res.data.token);
      localStorage.setItem('username', res.data.username);
      navigate('/');
    } catch (err) {
      alert(err.response?.data?.msg || "Login Failed");
    }
  };

  return (
    <div className="container my-5" style={{maxWidth: '450px'}}>
      <div className="card p-4 shadow-sm border-0">
        <h2 className="text-center fw-bold mb-4 text-dark">Sign In</h2>
        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label className="form-label">Email address</label>
            <input type="email" className="form-control" required onChange={e => setEmail(e.target.value)} />
          </div>
          <div className="mb-3">
            <label className="form-label">Password</label>
            <input type="password" className="form-control" required onChange={e => setPassword(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-warning w-100 mt-3 fw-bold">Enter Platform</button>
        </form>
      </div>
    </div>
  );
}

export default Login;