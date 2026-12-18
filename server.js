require('dotenv').config();
const express = require('express');
const session = require('express-session');
const helmet = require('helmet');
const bcrypt = require('bcryptjs');
const Parser = require('rss-parser');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
app.set('trust proxy', 1);
const rateLimit = require('express-rate-limit');
const DB = process.env.DATABASE_URL ? new (require('pg').Pool)({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } }) : null;
const cache = {};
if (process.env.NODE_ENV === 'production' && (!process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD === 'ChangezMoi123!' || !process.env.SESSION_SECRET)) { console.error('Définissez ADMIN_PASSWORD et SESSION_SECRET.'); process.exit(1); }
const parser = new Parser({ timeout: 12000, headers: { 'User-Agent': 'BahoNewsInWorld/1.0' } });
const PORT = Number(process.env.PORT || 3000);
const DATA = path.join(__dirname, 'data');
const ARTICLES = path.join(DATA, 'articles.json');
const DIRECT = path.join(DATA, 'direct.json');
const CATEGORIES = ['Actualités', 'Actualités dans le monde', 'Sports', 'Éducation', 'Technologie', 'Divertissement', 'Motivation'];
const SPORTS_FEEDS = [
  { name: 'BBC Sport', url: 'https://feeds.bbci.co.uk/sport/rss.xml' },
  { name: 'ESPN Football', url: 'https://www.espn.com/espn/rss/soccer/news' }
];
const NEWS_FEEDS = [
  { name: 'RFI Afrique', url: 'https://www.rfi.fr/fr/afrique/rss' },
  { name: 'BBC Afrique', url: 'https://feeds.bbci.co.uk/news/world/africa/rss.xml' }
];

if (!fs.existsSync(DATA)) fs.mkdirSync(DATA, { recursive: true });
for (const file of [ARTICLES, DIRECT]) if (!fs.existsSync(file)) fs.writeFileSync(file, '[]');
const read = file => { const k = path.basename(file); if (DB) return cache[k] || []; try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return []; } };
const write = (file, value) => { const k = path.basename(file); if (DB) { cache[k] = value; DB.query('INSERT INTO kv(name,value) VALUES($1,$2) ON CONFLICT (name) DO UPDATE SET value=$2', [k, JSON.stringify(value)]).catch(e => console.error('Erreur base de données:', e.message)); return; } fs.writeFileSync(file, JSON.stringify(value, null, 2)); };
const id = () => crypto.randomUUID();
const clean = value => String(value || '').trim().slice(0, 12000);

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: false }));
app.use(session({
  name: 'baho.sid', secret: process.env.SESSION_SECRET || 'development-only-change-this-secret',
  resave: false, saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 8 * 60 * 60 * 1000 }
}));
app.use('/api/admin/login', rateLimit({ windowMs: 15 * 60 * 1000, max: 10, message: { error: 'Trop de tentatives. Réessayez dans 15 minutes.' } }));
app.use(express.static(path.join(__dirname, 'public')));

const adminHash = bcrypt.hashSync(process.env.ADMIN_PASSWORD || 'ChangezMoi123!', 12);
const adminName = process.env.ADMIN_USERNAME || 'admin';
const requireAdmin = (req, res, next) => req.session && req.session.admin ? next() : res.status(401).json({ error: 'Connexion administrateur requise.' });

app.get('/api/site', (req, res) => res.json({ name: 'BAHO NEWS IN WORLD', slogan: 'L’information sans frontières.', categories: CATEGORIES, sports: { features: ['Scores et résultats', 'Calendrier des matchs', 'Classements', 'Meilleurs buteurs', 'Football en RDC et en Afrique', 'Compétitions internationales', 'Actualités des clubs et joueurs'], feeds: SPORTS_FEEDS.map(x => x.name) } }));
app.get('/api/articles', (req, res) => {
  const { category, q, featured } = req.query;
  let items = read(ARTICLES).filter(a => a.status === 'published');
  if (category) items = items.filter(a => a.category === category);
  if (featured === '1') items = items.filter(a => a.featured);
  if (q) { const term = String(q).toLowerCase(); items = items.filter(a => `${a.title} ${a.excerpt} ${a.content} ${a.category}`.toLowerCase().includes(term)); }
  items.sort((a,b) => new Date(b.publishedAt || b.createdAt) - new Date(a.publishedAt || a.createdAt));
  res.json(items);
});
app.get('/api/direct', (req, res) => res.json(read(DIRECT).sort((a,b) => new Date(b.createdAt)-new Date(a.createdAt))));
app.get('/api/admin/status', (req,res) => res.json({ authenticated: !!(req.session && req.session.admin) }));
app.post('/api/admin/login', async (req,res) => {
  const username = String(req.body.username || ''); const password = String(req.body.password || '');
  if (username !== adminName || !bcrypt.compareSync(password, adminHash)) return res.status(401).json({ error: 'Identifiants incorrects.' });
  req.session.admin = true; res.json({ ok: true });
});
app.post('/api/admin/logout', requireAdmin, (req,res) => req.session.destroy(() => res.json({ ok: true })));
app.get('/api/admin/articles', requireAdmin, (req,res) => res.json(read(ARTICLES).sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt))));
app.post('/api/admin/articles', requireAdmin, (req,res) => {
  const { title, excerpt, content, category, image, status, featured, language } = req.body;
  if (!clean(title) || !clean(content) || !CATEGORIES.includes(category)) return res.status(400).json({ error: 'Titre, contenu et rubrique sont obligatoires.' });
  const all = read(ARTICLES); const article = { id:id(), title:clean(title), excerpt:clean(excerpt), content:clean(content), category, image:clean(image), language: language === 'en' ? 'en' : 'fr', status: status === 'draft' ? 'draft' : 'published', featured:!!featured, source:'Rédaction BAHO NEWS', createdAt:new Date().toISOString(), publishedAt: status === 'draft' ? null : new Date().toISOString() };
  all.push(article); write(ARTICLES, all); res.json(article);
});
app.put('/api/admin/articles/:id', requireAdmin, (req,res) => {
  const all = read(ARTICLES); const i = all.findIndex(a=>a.id===req.params.id); if(i<0) return res.status(404).json({error:'Article introuvable.'});
  const b=req.body; if(b.category && !CATEGORIES.includes(b.category)) return res.status(400).json({error:'Rubrique invalide.'});
  all[i]={...all[i], title:clean(b.title ?? all[i].title), excerpt:clean(b.excerpt ?? all[i].excerpt), content:clean(b.content ?? all[i].content), category:b.category || all[i].category, image:clean(b.image ?? all[i].image), status:b.status || all[i].status, featured:b.featured === undefined ? all[i].featured : !!b.featured, publishedAt:(b.status==='published' && !all[i].publishedAt) ? new Date().toISOString() : all[i].publishedAt}; write(ARTICLES,all); res.json(all[i]);
});
app.delete('/api/admin/articles/:id', requireAdmin, (req,res) => { write(ARTICLES,read(ARTICLES).filter(a=>a.id!==req.params.id)); res.json({ok:true}); });
app.post('/api/admin/direct', requireAdmin, (req,res) => { if(!clean(req.body.text)) return res.status(400).json({error:'Le texte est obligatoire.'}); const all=read(DIRECT); const item={id:id(),text:clean(req.body.text),tag:clean(req.body.tag)||'DIRECT',createdAt:new Date().toISOString()}; all.push(item); write(DIRECT,all); res.json(item); });
app.delete('/api/admin/direct/:id', requireAdmin, (req,res) => { write(DIRECT,read(DIRECT).filter(x=>x.id!==req.params.id)); res.json({ok:true}); });

app.get('/api/admin/imports', requireAdmin, (req,res) => res.json(read(path.join(DATA,'imports.json'))));
app.post('/api/admin/imports/fetch', requireAdmin, async (req,res) => {
  const type = req.body.type === 'sports' ? 'sports' : 'news'; const feeds = type === 'sports' ? SPORTS_FEEDS : NEWS_FEEDS;
  const existing=read(ARTICLES); const queue=read(path.join(DATA,'imports.json')); let added=0; const errors=[];
  for (const feed of feeds) { try { const parsed=await parser.parseURL(feed.url); for(const item of (parsed.items||[]).slice(0,12)) { const link=item.link||''; if(!item.title || queue.some(x=>x.link===link) || existing.some(x=>x.sourceUrl===link)) continue; queue.push({id:id(),title:clean(item.title),excerpt:clean(item.contentSnippet||item.content||''),content:clean(item.contentSnippet||item.content||item.title),category:type==='sports'?'Sports':'Actualités dans le monde',source:feed.name,sourceUrl:link,publishedAt:item.isoDate||new Date().toISOString(),status:'pending'}); added++; } } catch(e) { errors.push(`${feed.name}: flux indisponible`); } }
  write(path.join(DATA,'imports.json'),queue); res.json({added,errors,queue:queue.filter(x=>x.status==='pending')});
});
app.post('/api/admin/imports/:id/approve', requireAdmin, (req,res) => { const file=path.join(DATA,'imports.json'); const queue=read(file); const item=queue.find(x=>x.id===req.params.id); if(!item) return res.status(404).json({error:'Élément introuvable.'}); const articles=read(ARTICLES); articles.push({id:id(),title:item.title,excerpt:item.excerpt,content:item.content,category:item.category,image:'',language:'fr',status:'published',featured:false,source:item.source,sourceUrl:item.sourceUrl,createdAt:new Date().toISOString(),publishedAt:new Date().toISOString()}); item.status='approved'; write(ARTICLES,articles); write(file,queue); res.json({ok:true}); });
app.post('/api/admin/imports/:id/reject', requireAdmin, (req,res) => { const file=path.join(DATA,'imports.json'); const queue=read(file); const item=queue.find(x=>x.id===req.params.id); if(!item) return res.status(404).json({error:'Élément introuvable.'}); item.status='rejected'; write(file,queue); res.json({ok:true}); });

app.get('*', (req,res) => res.sendFile(path.join(__dirname,'public','index.html')));
(async () => {
  if (DB) {
    await DB.query('CREATE TABLE IF NOT EXISTS kv (name text PRIMARY KEY, value jsonb NOT NULL)');
    for (const r of (await DB.query('SELECT name, value FROM kv')).rows) cache[r.name] = r.value;
  }
  app.listen(PORT, () => console.log(`BAHO NEWS IN WORLD prêt : http://localhost:${PORT}`));
})().catch(e => { console.error(e); process.exit(1); });
