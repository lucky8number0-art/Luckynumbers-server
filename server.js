const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');
const app = express();
app.use(cors({
  origin: 'https://zippy-paprenjak-67a3a7.netlify.app'
}));
  origin: 'https://zippy-paprenjak-67a3a7.netlify.app'
}));
app.use(express.json());

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

app.get('/', (req, res) => {
  res.send('Lucky Numbers 888 Server is Running!');
}); 
app.post('/api/bets', async (req, res) => {
  const { game, numbers, amount, name, link } = req.body;
  try {
    const result = await pool.query(
      'INSERT INTO bets (game, numbers, amount, name, link) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [game, numbers, amount, name, link]
    );
    res.json({ success: true, bet: result.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// Ito ang API para makuha ang lahat ng taya (para sa Admin)
app.get('/api/bets', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM bets ORDER BY created_at DESC');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
