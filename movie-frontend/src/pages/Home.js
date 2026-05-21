import React, { useState, useEffect } from 'react';
import { fetchTrendingMovies, searchMovies } from '../tmdb';
import { Link } from 'react-router-dom';

function Home() {
  const [movies, setMovies] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    fetchTrendingMovies().then(setMovies);
  }, []);

  const handleSearch = async (e) => {
    e.preventDefault();
    if (searchQuery.trim() !== '') {
      const results = await searchMovies(searchQuery);
      setMovies(results);
    }
  };

  return (
    <div className="container my-5">
      <form onSubmit={handleSearch} className="d-flex mb-5 justify-content-center mx-auto" style={{maxWidth: '600px'}}>
        <input 
          type="text" 
          className="form-control me-2 py-2 shadow-sm" 
          placeholder="Search for movies..." 
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        <button type="submit" className="btn btn-warning px-4 shadow-sm">Search</button>
      </form>

      <h2 className="mb-4 text-secondary border-bottom pb-2 fw-bold">Explore Movies</h2>
      <div className="row row-cols-1 row-cols-sm-2 row-cols-md-4 g-4">
        {movies.map(movie => (
          <div className="col" key={movie.id}>
            <div className="card h-100 border-0 shadow-sm bg-dark text-light">
              <img 
                src={`https://image.tmdb.org/t/p/w500${movie.poster_path}`} 
                className="card-img-top img-fluid rounded-top" 
                alt={movie.title} 
              />
              <div className="card-body d-flex flex-column justify-content-between">
                <h5 className="card-title text-truncate fs-6">{movie.title}</h5>
                <p className="card-text text-warning small">⭐ {movie.vote_average?.toFixed(1)} / 10</p>
                <Link to={`/movie/${movie.id}`} className="btn btn-sm btn-outline-warning w-100 mt-2">View Reviews</Link>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default Home;