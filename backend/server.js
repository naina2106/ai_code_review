import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { 
  initDb, 
  saveReview, 
  getReviewsHistory, 
  getReviewById, 
  deleteReviewById 
} from './database.js';
import { analyzeCode } from './analyzer.js';
import { getAiCodeReview } from './gemini.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Initialize SQLite database
initDb()
  .then(() => {
    console.log('SQLite database is ready.');
  })
  .catch((err) => {
    console.error('Failed to initialize database:', err);
  });

// API Routes

// Post code for analysis
app.post('/api/review', async (req, res) => {
  const { filename, language, codeContent } = req.body;

  if (!filename || !language || !codeContent) {
    return res.status(400).json({ error: 'Filename, language, and codeContent are required.' });
  }

  try {
    // Stage 1: Static Code Analysis
    const staticAnalysis = analyzeCode(filename, language, codeContent);

    // Stage 2: AI-Based Review
    let aiAnalysis;
    try {
      aiAnalysis = await getAiCodeReview(filename, language, codeContent);
    } catch (aiError) {
      console.error('Gemini API review error, returning simplified response:', aiError);
      aiAnalysis = {
        bugs: [{
          line: 1,
          description: `AI Analysis encountered an error: ${aiError.message}`,
          severity: 'critical',
          suggestion: 'Please verify your API key and network connection.'
        }],
        codeSmells: [],
        complexity: { score: 0, description: 'Unavailable', feedback: 'AI Analysis failed.' },
        namingSuggestions: [],
        performance: [],
        explanation: 'AI review failed to load.',
        documentation: '',
        refactoring: []
      };
    }

    // Save to Database
    const saved = await saveReview(filename, language, codeContent, staticAnalysis, aiAnalysis);
    res.status(201).json(saved);
  } catch (error) {
    console.error('Error handling code review:', error);
    res.status(500).json({ error: 'Internal Server Error during analysis.' });
  }
});

// Get review history list
app.get('/api/history', async (req, res) => {
  try {
    const history = await getReviewsHistory();
    res.json(history);
  } catch (error) {
    console.error('Error fetching history:', error);
    res.status(500).json({ error: 'Failed to retrieve history.' });
  }
});

// Get single review detail
app.get('/api/history/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const review = await getReviewById(id);
    if (!review) {
      return res.status(404).json({ error: 'Review not found.' });
    }
    res.json(review);
  } catch (error) {
    console.error('Error fetching review:', error);
    res.status(500).json({ error: 'Failed to retrieve review details.' });
  }
});

// Delete review
app.delete('/api/history/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const deleted = await deleteReviewById(id);
    if (!deleted) {
      return res.status(404).json({ error: 'Review not found to delete.' });
    }
    res.json({ message: 'Review successfully deleted.' });
  } catch (error) {
    console.error('Error deleting review:', error);
    res.status(500).json({ error: 'Failed to delete review.' });
  }
});

// Default root response
app.get('/', (req, res) => {
  res.send('AI Code Review Assistant API is running.');
});

// Start Express server
app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
