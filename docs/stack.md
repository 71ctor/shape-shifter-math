# Shape Shifter Math: Stack

This file describes the stack as it is today. It is not a list of limits. Change any part when a ticket needs it and record the reason in the ticket.

## Language
- TypeScript (strict)

## Framework
- Vite (vanilla-ts template), plain HTML and CSS
- Staying on Vite for now (decision in ticket S-2). React or Next.js can be used if the team decides to move.

## Graphs
- HTML Canvas 2D, drawn by hand
- A chart library such as Plotly can be added if a ticket needs it

## Maths
- Pure functions in src/maths.ts, independent of the UI
- Own expression parser in src/lab, no math.js (decision in S-2)

## AI
- Gemini Flash via @google/genai
- Called only from a Vercel function: /api/hint.ts
- API key in .env (local) and Vercel env vars (live), never in the browser
- If Gemini fails, show a fixed fallback hint. The app must still work with zero AI.

## Data
- No database
- localStorage for quiz score and progress

## Deploy
- Vercel, auto-deploy from GitHub main
- Public repo, .env never committed

## Folder layout
- index.html
- src/main.ts       app setup
- src/graph.ts      canvas drawing
- src/sliders.ts    parameter controls
- src/quiz.ts       guided activity and quiz
- src/lab/          graph lab
- api/hint.ts       Gemini call (server side)

## Rules
- Keep the core experience working with zero AI
- Small files, readable code
