# Concours Tutor — QCM Développement informatique (Maroc)

Practice app for the Moroccan *Technicien 3ème grade — Développement informatique* concours (Finances, Santé, Intérieur, Équipement, Justice…).

- **1048 QCM** in 17 categories (16 technical + Culture générale & Maroc), questions in French, corrections explained in English
- Every quiz goes **easy → medium → hard**
- **Examen blanc** (60 questions, 90 min, mark /20), Révision express, Mes erreurs, topic search
- **Problèmes types**: case studies from real papers (SQL on a schema, algorithms, subnetting, elections…)
- **26 short courses** with interactive tools (binary converter, subnet calculator, chmod)
- A static **JSON API**: `api/categories.json`, `api/questions/{id}.json`, `api/all.json`

## Run

```
npm install
npm run dev      # builds the JSON from data/ then starts Vite
npm test         # checks answers, levels, subnet maths, lesson coverage
npm run build    # production site in dist/
```

## Add or edit questions

Edit `data/*.txt`, then `npm run build` (it validates every question):

```
Q: Quel port utilise SSH ?
D: 1                      # 1 facile, 2 moyen, 3 difficile
+ 22                      # + correct (several allowed)
- 23                      # - wrong
E: Explanation in English.
S: Source (optional)
```

## Deploy

Static site: upload `dist/` to any static host (Netlify, Vercel, Cloudflare Pages, GitHub Pages).
`public/api/` is committed, so a host without Python can build with `npx vite build`.
