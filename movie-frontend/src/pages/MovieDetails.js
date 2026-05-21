import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { fetchMovieDetails } from '../tmdb';
import axios from 'axios';

function MovieDetails() {
  const { id } = useParams();
  const [movie, setMovie] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [rating, setRating] = useState(5);
  const [reviewText, setReviewText] = useState('');
  
  const token = localStorage.getItem('token');

  useEffect(() => {
    fetchMovieDetails(id).then(setMovie);
    fetchLocalReviews();
  }, [id]);

  const fetchLocalReviews = async () => {
    const res = await axios.get(`${(process.env.REACT_APP_API_URL ?? 'http://localhost:5000')}/api/reviews/${id}`);
    setReviews(res.data);
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${(process.env.REACT_APP_API_URL ?? 'http://localhost:5000')}/api/reviews`,
        { tmdbId: id, movieTitle: movie.title, rating, reviewText },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setReviewText('');
      fetchLocalReviews(); // Refresh component UI dynamically
    } catch (err) {
      alert("Error adding review");
    }
  };

  if (!movie) return <div className="text-center my-5">Loading...</div>;

  return (
    <div className="container my-5">
      <div className="row mb-5 bg-dark text-light p-4 rounded shadow">
        <div className="col-md-4">
          <img src={`https://image.tmdb.org/t/p/w500${movie.poster_path}`} className="img-fluid rounded" alt={movie.title} />
        </div>
        <div className="col-md-8">
          <h1 className="fw-bold mb-3">{movie.title}</h1>
          <p className="text-muted italic">{movie.tagline}</p>
          <p className="lead">{movie.overview}</p>
          <hr className="bg-light"/>
          <p><strong>Release Date:</strong> {movie.release_date}</p>
          <p><strong>Global Rating:</strong> ⭐ <span className="text-warning">{movie.vote_average?.toFixed(1)}</span></p>
        </div>
      </div>

      <div className="row">
        <div className="col-md-6 mb-4">
          <h3 className="fw-bold mb-3 text-secondary">User Reviews ({reviews.length})</h3>
          {reviews.length === 0 ? <p className="text-muted">No custom reviews yet. Add yours!</p> : (
            reviews.map(r => (
              <div className="card mb-3 shadow-sm border-0 bg-light" key={r._id}>
                <div className="card-body">
                  <h6 className="card-title fw-bold">{r.username} <span className="text-warning font-monospace float-end">⭐ {r.rating}/5</span></h6>
                  <p className="card-text text-dark">{r.reviewText}</p>
                  <span className="text-muted d-block small" style={{textAlign: 'right'}}>{new Date(r.createdAt).toLocaleDateString()}</span>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="col-md-6">
          <h3 className="fw-bold mb-3 text-secondary">Write a Review</h3>
          {token ? (
            <form onSubmit={handleReviewSubmit} className="p-4 border rounded bg-white shadow-sm">
              <div className="mb-3">
                <label className="form-label fw-semibold">Your Score</label>
                <select className="form-select" value={rating} onChange={(e) => setRating(e.target.value)}>
                  {[5,4,3,2,1].map(num => <option key={num} value={num}>{num} Stars</option>)}
                </select>
              </div>
              <div className="mb-3">
                <label className="form-label fw-semibold">Review Message</label>
                <textarea className="form-control" rows="4" required value={reviewText} onChange={(e) => setReviewText(e.target.value)} placeholder="What did you think of this film?"></textarea>
              </div>
              <button type="submit" className="btn btn-warning w-100 fw-bold">Submit Review</button>
            </form>
          ) : (
            <div className="alert alert-warning text-center">Please log in to leave an official review.</div>
          )}
        </div>
      </div>
    </div>
  );
}

export default MovieDetails;