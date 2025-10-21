// proxy/server.js — Express server: auth + scrape + static hosting
import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import * as cheerio from 'cheerio';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, '..');

const app = express();
app.use(express.json({ limit: '1mb' }));

// CORS
app.use((req,res,next)=>{
  res.setHeader('Access-Control-Allow-Origin','*');
  res.setHeader('Access-Control-Allow-Headers','Content-Type, Authorization');
  if(req.method==='OPTIONS') return res.end();
  next();
});

// ---- Simple auth (JSON-based users) ----
const usersPath = path.join(__dirname, 'users.json');
let users = {};
try{ users = JSON.parse(fs.readFileSync(usersPath,'utf-8')); }catch{ users = {"student":"password123"}; }

const tokens = new Map(); // token -> {username, created}

app.post('/api/login', (req,res) => {
  const { username, password } = req.body || {};
  if(!username || !password) return res.status(400).json({ error:'Missing username or password' });
  if(users[username] !== password) return res.status(401).json({ error:'Invalid credentials' });
  const token = Buffer.from(`${username}:${Date.now()}:${Math.random()}`).toString('base64url');
  tokens.set(token, { username, created: Date.now() });
  res.json({ token, user: { username } });
});

// auth middleware for /api/*
app.use('/api', (req,res,next) => {
  if(req.path === '/login') return next();
  const auth = req.headers.authorization || '';
  const m = auth.match(/^Bearer (.+)$/);
  if(!m || !tokens.has(m[1])) return res.status(401).json({ error:'Unauthorized' });
  next();
});

// ---- Scrape endpoint ----
app.post('/api/scrape', async (req, res) => {
  try{
    const { url } = req.body || {};
    if(!url) return res.status(400).json({ error: 'Missing url' });
    const resp = await fetch(url, { headers: { 'user-agent':'Mozilla/5.0' } });
    const html = await resp.text();
    if(!resp.ok) return res.status(resp.status).send(html);

    const $ = cheerio.load(html);
    const tables = $('table');
    const rows = [];
    tables.each((i,tbl)=>{
      const headers = $(tbl).find('th').map((_,th)=>$(th).text().trim().toLowerCase()).get();
      if(headers.join('|').includes('course') && (headers.join('|').includes('teacher') || headers.join('|').includes('instructor'))){
        $(tbl).find('tr').each((_,tr)=>{
          const cells = $(tr).find('td').map((__,td)=>$(td).text().trim()).get();
          if(cells.length>=2){
            const course = cells[0] || '';
            const teacher = cells[1] || '';
            const pctCell = cells.find(c => /%/.test(c)) || '';
            const percent = pctCell ? Number(pctCell.replace('%','').trim()) : undefined;
            const letter = cells.find(c => /^[A-F][+-]?$/.test(c)) || '';
            if(course) rows.push({ course, teacher, percent, letter });
          }
        });
      }
    });

    const seen = new Set(); const out = [];
    for(const r of rows){
      const k = (r.course||'').toLowerCase();
      if(!k || seen.has(k)) continue; seen.add(k); out.push(r);
    }
    res.json({ gradebook: out.slice(0,9) });
  }catch(e){
    res.status(500).json({ error: String(e) });
  }
});

// Static files
app.use(express.static(root, { extensions: ['html'] }));
app.get('*', (req,res)=> res.sendFile(path.join(root, 'index.html')));

const PORT = process.env.PORT || 3000;
app.listen(PORT, ()=> console.log(`GradeVue Purple running at http://localhost:${PORT}`));
