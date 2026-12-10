# Rules for Claude Code (Shape Shifter, PromptWars)

## Context
- Hackathon project. Submit by 18:30 Bangkok. Feature freeze after current task.
- Vic is on Windows PowerShell 5. Give PowerShell commands only.
- Stack: Vite vanilla-ts, Canvas 2D, api/hint.ts (Gemini), Vitest. See stack.md.

## Rules
- No new libraries.
- Don't change logic in maths.ts, quiz.ts or api/hint.ts unless asked.
- Keep every aria attribute, focus ring and WCAG AA contrast.
- Run npm test and tsc after every change.
- Never print or log the API key.
- Never commit. Vic commits.

## Report format (Vic pastes this to his advisor)
1. What changed (files)
2. Test count and pass/fail
3. Anything not checked or not working
4. Exact git add / commit command to run
Keep it under 15 lines. Plain English, no dashes.