# eBay Scout — SEO & Product Hunting Dashboard

A full-stack eBay market intelligence tool with live data from the eBay Browse API.

## Features

- 🔥 **Trending Products** — Real-time most-listed products on eBay
- 🏷️ **Keyword Research** — Volume + competition analysis for top search terms
- 🏆 **Opportunities** — Low-competition, high-demand niches ranked by opportunity score
- 🔍 **Product Lookup** — Search any product for full market analysis with live listings
- 📊 **Analytics Charts** — Competition vs demand, price distribution, keyword volume

---

## Quick Start (Local)

### 1. Install dependencies

```bash
npm install
```

### 2. Set up your eBay credentials

Copy the example env file and fill in your credentials from developer.ebay.com/my/keys:

```bash
cp .env.example .env
```

Edit `.env`:

```
EBAY_CLIENT_ID=your_app_id_here
EBAY_CLIENT_SECRET=your_cert_id_here
PORT=3000
```

### 3. Run the server

```bash
npm start
```

Open **http://localhost:3000** in your browser.

---

## Deploy to Railway (Recommended — Free)

Railway is the easiest platform for Node.js apps with environment variables.

1. Push your code to GitHub (see below)
2. Go to [railway.app](https://railway.app) → New Project → Deploy from GitHub
3. Select your repo
4. Add environment variables in the Railway dashboard:
   - `EBAY_CLIENT_ID` → your App ID
   - `EBAY_CLIENT_SECRET` → your Cert ID
5. Railway auto-deploys on every push ✓

---

## Deploy to Render (Also free)

1. Push to GitHub
2. Go to [render.com](https://render.com) → New Web Service → Connect GitHub
3. Set Build Command: `npm install`
4. Set Start Command: `npm start`
5. Add environment variables (same as above)
6. Deploy ✓

---

## Deploy to Heroku

```bash
# Login
heroku login

# Create app
heroku create your-app-name

# Set credentials
heroku config:set EBAY_CLIENT_ID=your_app_id_here
heroku config:set EBAY_CLIENT_SECRET=your_cert_id_here

# Deploy
git push heroku main
```

---

## Push to GitHub

```bash
git init
git add .
git commit -m "Initial commit — eBay Scout"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
git push -u origin main
```

> ⚠️ **Security:** The `.gitignore` already excludes `.env`. Never commit your real credentials.
> Use `.env.example` to share the template (credentials blanked out).

---

## Project Structure

```
ebay-scout/
├── server.js          ← Node.js/Express backend + eBay API calls
├── package.json
├── .env               ← Your credentials (NOT committed)
├── .env.example       ← Template (safe to commit)
├── .gitignore
└── public/
    ├── index.html     ← Frontend SPA
    ├── css/
    │   └── style.css
    └── js/
        └── app.js
```

---

## eBay API Notes

This app uses the **eBay Browse API** (v1) with **Client Credentials** grant:
- Scope: `https://api.ebay.com/oauth/api_scope`
- No user login required for product search
- Rate limit: 5,000 calls/day on free tier

If you see "API offline" in the sidebar, check:
1. Your Cert ID (Client Secret) is correct
2. Your eBay app is in **Production** mode (not Sandbox)
3. The Browse API is enabled for your keyset at developer.ebay.com

---

## License

MIT — free to use and modify.
