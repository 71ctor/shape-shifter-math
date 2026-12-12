# Shape Shifter Math: Stack

## Language
- TypeScript (strict)

## Framework
- Vite (vanilla-ts template), no React
- Plain HTML + CSS, no UI library

## Graphs
- HTML Canvas 2D, drawn by hand
- Plotly only if canvas gets too slow

## AI
- Gemini Flash via @google/genai
- Called ONLY from a Vercel function: /api/hint.ts
- API key in .env (local) and Vercel env vars (live)
- If Gemini fails, show a fixed fallback hint. The sim must still work.

## Data
- No database
- localStorage for quiz score and progress

## Deploy
- Vercel, auto-deploy from GitHub main
- Public repo, .env never committed

## Folder layout
- index.html
- src/main.ts       app setup
- src/graph.ts      draws y = a·f(b(x − c)) + d
- src/sliders.ts    a, b, c, d controls
- src/quiz.ts       guided activity + quiz
- api/hint.ts       Gemini call (server side)

## Rules
- Keep the core sim working with zero AI
- Small files, readable code I can explain