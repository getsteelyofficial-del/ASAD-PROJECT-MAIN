const express = require('express');
const router = express.Router();
const Review = require('../models/Review');
const auth = require('../middleware/auth');

// Add a Review (Protected)
router.post('/', auth, async (req, res) => {
  const { tmdbId, movieTitle, rating, reviewText } = req.body;
  try {
    const newReview = new Review({
      tmdbId,
      movieTitle,
      rating,
      reviewText,
      userId: req.user.id,
      username: req.user.username
    });
    const review = await newReview.save();
    res.json(review);
  } catch (err) {
    res.status(500).send('Server Error');
  }
});

// Get Reviews for a Specific Movie (Public)
router.get('/:tmdbId', async (req, res) => {
  try {
    const reviews = await Review.find({ tmdbId: req.params.tmdbId }).sort({ createdAt: -1 });
    res.json(reviews);
  } catch (err) {
    res.status(500).send('Server Error');
  }
});

module.exports = router;
