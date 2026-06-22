const express = require('express');
const cors = require('cors');
const path = require('path');
const fetch = (...args) => import('node-fetch').then(({ default: f }) => f(...args));
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ─── eBay credentials ───────────────────────────────────────────────────────
const CLIENT_ID     = process.env.EBAY_CLIENT_ID;
const CLIENT_SECRET = process.env.EBAY_CLIENT_SECRET;
const EBAY_BASE     = 'https://api.ebay.com';

// ─── Token cache ─────────────────────────────────────────────────────────────
let tokenCache = { token: null, expiry: 0 };

async function getAccessToken() {
  if (tokenCache.token && Date.now() < tokenCache.expiry) return tokenCache.token;
  const creds = Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString('base64');
  const res = await fetch(`${EBAY_BASE}/identity/v1/oauth2/token`, {
    method: 'POST',
    headers: { Authorization: `Basic ${creds}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=client_credentials&scope=https%3A%2F%2Fapi.ebay.com%2Foauth%2Fapi_scope'
  });
  const data = await res.json();
  if (!data.access_token) throw new Error(data.error_description || 'Token fetch failed');
  tokenCache = { token: data.access_token, expiry: Date.now() + (data.expires_in - 60) * 1000 };
  return tokenCache.token;
}

// ─── Helper: eBay Browse search ──────────────────────────────────────────────
async function ebaySearch(query, { limit = 20, categoryId = null, sort = 'newlyListed' } = {}) {
  const token = await getAccessToken();
  let url = `${EBAY_BASE}/buy/browse/v1/item_summary/search?q=${encodeURIComponent(query)}&limit=${limit}&sort=${sort}`;
  if (categoryId) url += `&category_ids=${categoryId}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}`, 'X-EBAY-C-MARKETPLACE-ID': 'EBAY_US' }
  });
  return res.json();
}

// ─── Routes ──────────────────────────────────────────────────────────────────

// Health check
app.get('/api/health', (_, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

// Trending products
app.get('/api/trending', async (req, res) => {
  const queries = [
    'wireless earbuds', 'smart watch', 'gaming keyboard', 'vintage jacket',
    'sneakers', 'phone case', 'led strip lights', 'yoga mat', 'air fryer', 'portable charger'
  ];
  const catId = req.query.category || null;
  try {
    const results = await Promise.allSettled(
      queries.map(q => ebaySearch(q, { limit: 10, categoryId: catId }))
    );
    const products = results
      .filter(r => r.status === 'fulfilled' && r.value?.itemSummaries)
      .map((r, i) => {
        const items = r.value.itemSummaries;
        const total = r.value.total || items.length;
        const prices = items.filter(it => it.price).map(it => parseFloat(it.price.value));
        const avgPrice = prices.length ? (prices.reduce((a, b) => a + b, 0) / prices.length).toFixed(2) : '0.00';
        return { keyword: queries[i], total, avgPrice: parseFloat(avgPrice), items: items.slice(0, 5) };
      });
    res.json({ success: true, products });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Search a specific product
app.get('/api/search', async (req, res) => {
  const { q, category, limit = 20 } = req.query;
  if (!q) return res.status(400).json({ success: false, error: 'q is required' });
  try {
    const data = await ebaySearch(q, { limit: parseInt(limit), categoryId: category || null });
    if (!data.itemSummaries) return res.json({ success: true, total: 0, items: [] });
    const items = data.itemSummaries;
    const prices = items.filter(it => it.price).map(it => parseFloat(it.price.value));
    const avgPrice = prices.length ? (prices.reduce((a, b) => a + b, 0) / prices.length).toFixed(2) : '0.00';
    const minPrice = prices.length ? Math.min(...prices).toFixed(2) : '0.00';
    const maxPrice = prices.length ? Math.max(...prices).toFixed(2) : '0.00';
    res.json({ success: true, keyword: q, total: data.total || items.length, avgPrice: parseFloat(avgPrice), minPrice: parseFloat(minPrice), maxPrice: parseFloat(maxPrice), items });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Opportunities — low competition niches
app.get('/api/opportunities', async (req, res) => {
  const niches = [
    'handmade jewelry', 'vintage postcards', 'rare coins', 'antique tools',
    'retro clothing', 'enamel pins', 'custom patches', 'wooden toys',
    'ceramic mugs', 'small appliances', 'craft supplies', 'board games'
  ];
  try {
    const results = await Promise.allSettled(niches.map(q => ebaySearch(q, { limit: 5 })));
    const opps = results
      .filter(r => r.status === 'fulfilled' && r.value?.itemSummaries)
      .map((r, i) => {
        const items = r.value.itemSummaries;
        const total = r.value.total || items.length;
        const prices = items.filter(it => it.price).map(it => parseFloat(it.price.value));
        const avgPrice = prices.length ? (prices.reduce((a, b) => a + b, 0) / prices.length).toFixed(2) : '0.00';
        const compLevel = total < 100 ? 'Low' : total < 500 ? 'Medium' : 'High';
        const score = total < 100 ? 95 : total < 500 ? 65 : 20;
        return { keyword: niches[i], total, avgPrice: parseFloat(avgPrice), compLevel, opportunityScore: score };
      })
      .sort((a, b) => b.opportunityScore - a.opportunityScore);
    res.json({ success: true, opportunities: opps });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Keywords analytics
app.get('/api/keywords', async (req, res) => {
  const keywords = [
    'wireless', 'vintage', 'handmade', 'gaming', 'collectible',
    'organic', 'custom', 'rare', 'refurbished', 'bundle'
  ];
  try {
    const results = await Promise.allSettled(keywords.map(k => ebaySearch(k, { limit: 5 })));
    const kws = results
      .filter(r => r.status === 'fulfilled' && r.value)
      .map((r, i) => {
        const total = r.value.total || 0;
        const compPct = Math.min(100, Math.round((total / 10000) * 100));
        return { keyword: keywords[i], volume: total, competitionPct: compPct, level: compPct < 30 ? 'Low' : compPct < 70 ? 'Medium' : 'High' };
      });
    res.json({ success: true, keywords: kws });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Catch-all → serve index.html
app.get('*', (_, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

app.listen(PORT, () => console.log(`eBay Scout running on http://localhost:${PORT}`));
