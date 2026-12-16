const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');
const app = express();

app.use(cors());
app.use(express.json());

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

app.get('/', (req, res) => {
  res.send('Lucky Numbers 888 Server is Running!');
});

// Generate ticket number
function generateTicket() {
  const date = new Date();
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const random = Math.floor(Math.random() * 90000) + 10000;
  return `TKT-${yyyy}${mm}${dd}-${random}`;
}

// Queue system
let queue = [];
let isProcessing = false;

async function processQueue() {
  if (isProcessing || queue.length === 0) return;
  isProcessing = true;

  while (queue.length > 0) {
    const { req, res } = queue.shift();
    try {
      await saveBet(req, res);
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: err.message });
    }
    await new Promise(r => setTimeout(r, 200));
  }

  isProcessing = false;
}

async function saveBet(req, res) {
  const { game, numbers, amount, name, phone } = req.body;
  const ticketNum = generateTicket();
  const now = new Date();
  const phtDate = new Date(now.getTime() + 8 * 3600000);
  const drawDate = phtDate.toISOString().split('T')[0];
  const drawTime = '9:00 PM';

  const result = await pool.query(
    `INSERT INTO bets (game, numbers, amount, name, phone, ticket_number, status, draw_date, draw_time) 
     VALUES ($1, $2, $3, $4, $5, $6, 'PENDING', $7, $8) RETURNING *`,
    [game, numbers, amount, name, phone || 'N/A', ticketNum, drawDate, drawTime]
  );
  res.json({ success: true, bet: result.rows[0], ticket: ticketNum });
}

// POST bets — save agad sa database + generate ticket (PENDING)
app.post('/api/bets', async (req, res) => {
  queue.push({ req, res });
  processQueue();
});

// GET all bets (for Admin)
app.get('/api/bets', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM bets ORDER BY created_at DESC');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET tickets by Facebook Name (for My Tickets)
app.get('/api/tickets/:fbName', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM bets WHERE LOWER(name) LIKE LOWER($1) ORDER BY created_at DESC',
      [`%${req.params.fbName}%`]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST verify bet (for Admin)
app.post('/api/verify/:id', async (req, res) => {
  try {
    const result = await pool.query(
      "UPDATE bets SET status = 'VERIFIED', verified_at = NOW() WHERE id = $1 RETURNING *",
      [req.params.id]
    );
    res.json({ success: true, bet: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE bet (for Admin - tanggalin ang hindi nagbayad)
app.delete('/api/bets/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM bets WHERE id = $1', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
