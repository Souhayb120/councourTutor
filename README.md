# Concours Tutor — QCM Développement informatique (Maroc)

Practice app for the Moroccan *Technicien 3ème grade — Développement informatique* concours (Finances, Santé, Intérieur, Équipement, Justice…).

- **1101 QCM** in 18 categories (16 technical + Culture générale & Maroc + Droit du numérique & fonction publique), questions in French, corrections explained in English
- Every quiz goes **easy → medium → hard**
- **Parcours**: a 7-phase study plan (bases → réseaux → BD → programmation → systèmes → culture & droit → sprint final), each step ticked automatically, with a pace computed from the concours date
- **Session du jour** (due reviews + weakest subject + new questions), **spaced repetition** (1, 3, 7, 14, 30 days), "J'hésite" confidence check
- **Examen blanc** (60 questions, 90 min, mark /20, also shown with −0.25 per wrong answer), Révision express, Mes erreurs, topic search
- **Épreuve écrite**: SQL, MCD → MLD, normalisation, algorithms, addressing plan, Java, with model answers and a self-marking checklist
- **Exercices de calcul**: endless generated subnet and base-conversion exercises
- **Problèmes types**: case studies from real papers (SQL on a schema, algorithms, subnetting, elections…)
- **30 short courses** with interactive tools (binary converter, subnet calculator, chmod)
- Fully static (no backend): progress is kept in the browser; works offline and installs as an app (PWA) once built
- A static **JSON API**: `api/categories.json`, `api/questions/{id}.json`, `api/all.json`

## Run

```
npm install
npm run dev      # builds the JSON from data/ then starts Vite
npm test         # checks answers, levels, subnet maths, lesson coverage, runs the written-test SQL answers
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
