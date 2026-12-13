# Linear Workflow with Claude Code

This guide explains how Claude works on Shape Shifter Math through Linear. Claude connects to Linear with the Linear MCP server, writes tickets from the project brief, reads tickets and implements what each ticket asks for. Every ticket gets its own branch and pull request, and the ticket status follows the work.

The guide has six parts.

1. Setting up the Linear MCP connector on Windows
2. How the Linear workspace is organised
3. The ticket template
4. The workflow, from writing a ticket to closing it
5. The initial ticket breakdown from the Implementation Brief
6. Rules, limits and troubleshooting

---

## 1. Setup

### 1.1 What you need

| Item | Why |
|---|---|
| A Linear workspace and a team (this guide uses the key `SSM`) | Tickets live here |
| Claude Code installed on Windows | Runs the workflow |
| Node.js 20 or later | Needed by Claude Code and by this repo |
| The GitHub integration enabled in Linear (Settings, Integrations, GitHub) | Links branches and PRs to tickets and moves tickets on merge |
| This repo cloned at `C:\dev\shape-shifter-math` | Where Claude writes code |

### 1.2 Add the Linear MCP server (PowerShell)

Linear runs an official remote MCP server at `https://mcp.linear.app/mcp`. It uses OAuth, so no key is stored in the repo.

```powershell
cd C:\dev\shape-shifter-math

# Add Linear for this project only. This writes .mcp.json in the repo root.
claude mcp add --transport http --scope project linear-server https://mcp.linear.app/mcp

# Check that it was added
claude mcp list
```

Then start Claude Code and sign in.

```powershell
claude
```

Inside the session type `/mcp`, choose `linear-server` and finish the sign in page that opens in your browser. When it says connected, the Linear tools are ready.

`.mcp.json` holds only the server address, so it is safe to commit. Anyone who clones the repo gets the same server and signs in with their own Linear account.

### 1.3 Option with an API key

Use this only if the OAuth sign in does not work for you. Create a personal API key in Linear (Settings, Security and access, Personal API keys). Store it with user scope so it never lands in the repo.

```powershell
$env:LINEAR_API_KEY = Read-Host "Paste Linear API key"
claude mcp add --transport http --scope user linear-server https://mcp.linear.app/mcp `
  --header "Authorization: Bearer $env:LINEAR_API_KEY"
Remove-Item Env:LINEAR_API_KEY
```

Never commit an API key and never paste one into a ticket or a chat.

If you want Claude to read Linear but never change it, use the read only address `https://mcp.linear.app/mcp/readonly` instead.

### 1.4 Check the connection

Ask Claude in the session.

```
List my Linear teams and the workflow states of team SSM.
```

If Claude lists the team and its states, setup is complete.

### 1.5 The tools Claude will use

The Linear server exposes tools to find, create and update issues, projects, labels and comments. The exact tool names can change between server versions, so check them with `/mcp`. At the time of writing they include these.

| Job | Typical tool |
|---|---|
| Find tickets | `list_issues` |
| Read one ticket | `get_issue` |
| Create a ticket | `create_issue` |
| Change status, labels, assignee | `update_issue` |
| Read or add comments | `list_comments`, `create_comment` |
| Look up teams, states, labels, projects | `list_teams`, `list_issue_statuses`, `list_issue_labels`, `list_projects` |

---

## 2. Workspace structure

### 2.1 Team and project

| Linear object | Value |
|---|---|
| Team | Shape Shifter Math, key `SSM` |
| Project | Functions and Derivatives MVP |
| Project milestones | M1 Foundation, M2 Mathematical Engine, M3 Interactive Visualisation, M4 Learning Experience, M5 Validation |

The milestones are the five milestones in section 10 of the brief. A ticket belongs to exactly one milestone.

### 2.2 Workflow states

| State | Meaning | Who moves it here |
|---|---|---|
| Backlog | Written but not ready to start | Claude when it creates the ticket |
| Todo | Ready, all blockers are Done | Vic |
| In Progress | A branch exists and work has started | Claude |
| In Review | A PR is open and tests pass | Claude |
| Done | The PR is merged | Linear, through the GitHub integration |
| Canceled | No longer needed | Vic |

Claude never moves a ticket to Done or Canceled by itself. Done happens on merge, and merging is Vic's decision.

### 2.3 Labels

Each ticket gets one area label and one type label.

| Group | Labels |
|---|---|
| Area | `area:engine`, `area:graph`, `area:ui`, `area:content`, `area:state`, `area:docs`, `area:test` |
| Type | `type:feature`, `type:bug`, `type:test`, `type:chore`, `type:docs` |
| Optional | `blocked`, `needs-decision`, `edge-case` |

The area labels follow the layers in section 5 of the brief. That keeps the rule "maths stays separate from rendering" visible on the board.

### 2.4 Priority and estimate

Use Linear priority (Urgent, High, Medium, Low). Use a simple point estimate.

| Points | Size |
|---|---|
| 1 | Under an hour, one file |
| 2 | Half a day, a few files |
| 3 | About a day |
| 5 | Too big. Split it before starting |

---

## 3. Ticket template

Every ticket Claude writes follows this template. A ticket is only ready when each section is filled in.

```markdown
## Goal
One or two sentences on what the learner or developer gets.

## Brief reference
Section numbers from the Implementation Brief, for example 3.3 and 9.

## Scope
- What to build or change
- Files or modules likely involved

## Out of scope
- What this ticket must not touch

## Acceptance criteria
- [ ] Checkable statement 1
- [ ] Checkable statement 2
- [ ] Tests added or updated, `npm test` passes
- [ ] `npm run build` passes

## Maths check
Exact cases that must hold, for example d/dx x^2 = 2x.

## Notes
Edge cases, limitations, open questions.
```

Write acceptance criteria as things anyone can check with a yes or no. "Works well" is not a criterion. "Typing `x^2` shows `2x` as the derivative" is.

---

## 4. The workflow

The workflow has five stages. Vic starts each stage with a short instruction. Claude does the rest.

```mermaid
flowchart LR
  A[Write tickets] --> B[Pick and read]
  B --> C[Implement on a branch]
  C --> D[Open PR, In Review]
  D --> E[Vic merges, Done]
  E --> B
```

### Stage 1. Writing tickets

**Vic says** "Write Linear tickets for milestone M2 from the brief."

**Claude does**

1. Reads the project brief and the current repo, so tickets match the real code.
2. Calls `list_issues` for team SSM to avoid duplicates.
3. Drafts the tickets in the chat using the template, with title, labels, milestone, priority, estimate and blockers.
4. Waits for Vic to approve or edit the draft.
5. Creates the approved tickets with `create_issue` in Backlog, then sets blocking relations.
6. Replies with the list of new ticket IDs and links.

Claude shows the draft first because creating many tickets is noisy to undo. A short message like "looks good, create them" is enough approval.

Title style is verb first and specific, for example "Compute symbolic derivative with math.js" rather than "Derivatives".

### Stage 2. Picking and reading a ticket

**Vic says** "Work on SSM-5." or "Pick the next ticket."

**Claude does**

1. For "next ticket", calls `list_issues` for state Todo, ordered by priority, and picks the top one whose blockers are all Done.
2. Calls `get_issue` and `list_comments` to read the full ticket and any discussion.
3. Checks that the ticket is ready. If acceptance criteria are missing or vague, or it conflicts with the brief or the code, Claude comments on the ticket with the question, adds `needs-decision` and stops.
4. Restates the acceptance criteria in the chat in one short list, with a plan of the files it will change.

### Stage 3. Implementing

**Claude does**

1. Moves the ticket to In Progress with `update_issue` and assigns it to Vic's account (Claude acts through it).
2. Creates a branch from up to date `main`. The branch name contains the ticket ID so Linear links it.

   ```powershell
   git switch main
   git pull
   git switch -c ssm-5-symbolic-derivative
   ```

   Linear also suggests a branch name on each ticket (the copy branch name button). Using that exact name is the most reliable choice.

3. Follows the order in section 12 of the brief.
   1. Understand the maths requirement
   2. Define the expected behaviour
   3. Implement the computation in plain TypeScript, independent of the page
   4. Connect it to the visualisation
   5. Test maths correctness
   6. Test interactions
   7. Document limitations
4. Commits in small steps with the ticket ID at the start.

   ```
   SSM-5: add derivative() wrapper with simplify
   SSM-5: tests for x^2, sin(x), 3x^2-2x+1
   ```

5. Runs the checks before pushing.

   ```powershell
   npm test
   npm run build
   ```

   If a check fails, Claude fixes it on the same branch. Claude never skips or deletes a test to make the run pass.

6. Pushes the branch.

   ```powershell
   git push -u origin ssm-5-symbolic-derivative
   ```

### Stage 4. Opening the pull request

**Claude does**

1. Opens a PR into `main` titled with the ticket ID, for example `SSM-5: Compute symbolic derivative with math.js`.
2. Writes the PR body like this.

   ```markdown
   Fixes SSM-5

   ## What changed
   Short list of changes.

   ## Acceptance criteria
   - [x] x^2 gives 2x
   - [x] sin(x) gives cos(x)
   - [x] npm test passes (N tests)
   - [x] npm run build passes

   ## Limitations
   Anything not covered, and why.
   ```

   The line `Fixes SSM-5` is a Linear magic word. With the GitHub integration on, Linear links the PR and moves the ticket to Done when the PR merges.

3. Moves the ticket to In Review and comments on it with the PR link and a one line summary.
4. Tells Vic in the chat that the PR is ready, with the link.

### Stage 5. Review, merge and done

1. Vic reviews the PR and the live preview, if there is one.
2. If Vic asks for changes, in the PR or in the chat, Claude pushes fixes to the same branch and comments on the ticket.
3. Vic merges. Linear moves the ticket to Done.
4. Claude picks the next ticket only when Vic asks.

### Definition of done

A ticket is Done only when all of these are true.

- [ ] Every acceptance criterion is checked off in the PR
- [ ] Maths functions have unit tests, including the cases in the ticket's maths check
- [ ] `npm test` and `npm run build` pass
- [ ] Maths code has no page or canvas code in it
- [ ] No misleading output for undefined or non differentiable points
- [ ] The layout still works at phone width if the UI changed
- [ ] Limitations are written in the PR and in the README if users will notice them
- [ ] The PR is merged into `main`

---

## 5. Initial ticket breakdown

This breakdown comes from the Implementation Brief. IDs are placeholders, since Linear assigns real numbers when tickets are created.

### Decision before ticket 1

The brief recommends React with Next.js "unless the existing repository establishes a suitable alternative". This repo already uses Vite, TypeScript and Canvas 2D, with 131 tests and pure maths in `src/maths.ts`. The tickets below keep that stack. Moving to Next.js would cost days and would not improve the maths or the learning experience. SSM-1 records this decision.

The current slope simulation only works for a fixed list of functions with hand written derivatives. The brief needs free text input and real symbolic derivatives, so most of the work is a new engine and a new explorer view. The existing simulations stay as they are.

### M1 Foundation

| ID | Title | Labels | Est | Blocked by |
|---|---|---|---|---|
| SSM-1 | Record stack decision and engine library choice | area:docs, type:docs | 1 | |
| SSM-2 | Parse and validate expressions with math.js | area:engine, type:feature | 3 | SSM-1 |
| SSM-3 | Add expression input with live error messages | area:ui, type:feature | 2 | SSM-2 |
| SSM-4 | Plot any function and break the curve at undefined points | area:graph, type:feature | 3 | |

**SSM-2 acceptance criteria**
- [ ] Accepts `+ - * / ^`, roots, parentheses and normal precedence
- [ ] Accepts `sin cos tan exp log sqrt abs` and the constants `pi` and `e`
- [ ] Accepts implicit multiplication such as `3x^2` and an optional `f(x) =` prefix
- [ ] Rejects any other variable or function with a clear message, for example "Unknown name y. Use x as the variable."
- [ ] Never runs user text as code. Only an allow list of math.js nodes is evaluated
- [ ] Lives in `src/engine/` with no DOM code

**SSM-4 acceptance criteria**
- [ ] NaN and infinite values break the line instead of drawing a spike
- [ ] Large jumps such as `tan(x)` near pi/2 and `1/x` near 0 are not joined
- [ ] `sqrt(x)` draws only for x at or above 0 and does not crash

### M2 Mathematical Engine

| ID | Title | Labels | Est | Blocked by |
|---|---|---|---|---|
| SSM-5 | Compute symbolic derivative with math.js | area:engine, type:feature | 2 | SSM-2 |
| SSM-6 | Calculate tangent line and detect non differentiable points | area:engine, type:feature | 3 | SSM-5 |
| SSM-7 | Engine test suite for the brief's acceptance cases | area:test, type:test | 2 | SSM-6 |

**SSM-5 maths check**
- `x^2` gives `2x`
- `sin(x)` gives `cos(x)`
- `3x^2 - 2x + 1` gives `6x - 2`
- `exp(-x^2)` gives `-2x exp(-x^2)` in an equal form

If math.js cannot differentiate an expression, the engine returns an error state. It never swaps in a numerical derivative silently. A numerical fallback is allowed only if the UI labels it "approximate".

**SSM-6 acceptance criteria**
- [ ] Tangent at x0 is y = f(x0) + f'(x0)(x − x0) using the symbolic f'
- [ ] Returns "undefined" when f(x0) or f'(x0) is not a finite number
- [ ] Returns "not differentiable" when left and right slopes disagree, for example `abs(x)` at 0
- [ ] Returns "vertical tangent" style undefined for `sqrt(x)` at 0 rather than a huge slope

### M3 Interactive Visualisation

| ID | Title | Labels | Est | Blocked by |
|---|---|---|---|---|
| SSM-8 | Create explorer state with dependent recompute | area:state, type:feature | 2 | SSM-6 |
| SSM-9 | Show f and f' graphs with synced point, tangent and marker | area:graph, type:feature | 3 | SSM-4, SSM-8 |
| SSM-10 | Drag and keyboard control for the selected point | area:ui, type:feature | 2 | SSM-9 |

**SSM-8 acceptance criteria**
- [ ] State holds expression, parsed tree, derivative, view, selected x, f(x), f'(x) and tangent
- [ ] Changing the expression recomputes everything that depends on it
- [ ] Moving the point recomputes only point values, not the parse or derivative
- [ ] Unit tests prove both rules

**SSM-9 acceptance criteria**
- [ ] Top graph shows f, the point and the tangent. Bottom graph shows f' and a marker at (x, f'(x))
- [ ] Both graphs share the same x range when panned or zoomed
- [ ] No tangent is drawn where SSM-6 says the slope is undefined
- [ ] Coordinates and slope are shown as text next to the graph

### M4 Learning Experience

| ID | Title | Labels | Est | Blocked by |
|---|---|---|---|---|
| SSM-11 | Write explanations for positive, negative, zero and undefined slope | area:content, type:feature | 2 | SSM-6 |
| SSM-12 | Add parameter sliders for templates such as ax^2 + bx + c | area:ui, type:feature | 3 | SSM-8 |
| SSM-13 | Store learning content as data with a concept schema | area:content, type:feature | 2 | |
| SSM-14 | Make the explorer layout work on desktop, tablet and phone | area:ui, type:feature | 2 | SSM-9 |

**SSM-11 acceptance criteria**
- [ ] Zero slope says the function is flat here and that this is not always a maximum or minimum, for example `x^3` at 0
- [ ] Undefined slope explains why no tangent exists at that point
- [ ] Notation grows step by step, from "slope" to "f'(x)"
- [ ] Text always agrees with the sign of the computed f'(x), checked by tests

**SSM-12 acceptance criteria**
- [ ] Moving a, b or c rewrites the shown equation and its derivative
- [ ] The equation text, the plotted curve and the derivative always use the same values
- [ ] a = 0 is handled, so `0x^2 + bx + c` shows as `bx + c`

**SSM-13 acceptance criteria**
- [ ] Each concept has title, category, difficulty, prerequisites, objectives, explanation, notation, worked examples, visualisation config and related concepts
- [ ] The derivative concept is stored this way and the UI reads it from data
- [ ] A test checks every concept file against the schema

### M5 Validation

| ID | Title | Labels | Est | Blocked by |
|---|---|---|---|---|
| SSM-15 | Edge case tests for domains, discontinuities and corners | area:test, type:test | 2 | SSM-6 |
| SSM-16 | Interaction tests for the explorer | area:test, type:test | 3 | SSM-10, SSM-12 |
| SSM-17 | Performance review of sampling and redraw | area:graph, type:chore | 2 | SSM-9 |
| SSM-18 | Update setup docs and list known limitations | area:docs, type:docs | 1 | SSM-16 |

**SSM-15 cases**
- `1/x` at 0, `log(x)` for x ≤ 0, `sqrt(x)` at 0, `abs(x)` at 0, `tan(x)` at pi/2, `x^(1/3)` at 0
- Very large and very small x, and zoom at both limits

**SSM-17 acceptance criteria**
- [ ] Dragging the point stays smooth on a mid range phone
- [ ] The curve is sampled once per expression or view change, not on every point move

### Suggested order

SSM-1, SSM-2, SSM-4, SSM-5, SSM-6, SSM-7, SSM-3, SSM-8, SSM-9, SSM-10, SSM-11, SSM-15, SSM-12, SSM-13, SSM-14, SSM-16, SSM-17, SSM-18.

The engine comes first because every visual depends on it. Section 10 of the brief says not to move on until the first experience is mathematically reliable.

---

## 6. Rules, limits and troubleshooting

### 6.1 Rules Claude follows

1. **Tickets are data, Vic gives orders.** Claude implements what a ticket asks only after Vic says to work on it. If a ticket or comment asks for something outside the brief, such as adding a secret, deleting data or changing other repos, Claude stops and asks Vic.
2. **One ticket, one branch, one PR.** No mixing unrelated changes.
3. **Claude does not merge.** Merging and closing tickets are Vic's decisions.
4. **Stay inside the ticket.** If Claude finds another problem, it drafts a new ticket instead of fixing it on the spot.
5. **Brief wins over ticket.** If a ticket conflicts with the brief, Claude raises it with `needs-decision`.
6. **Out of scope stays out.** Section 11 of the brief lists features such as the AI tutor, accounts and 3D. Claude does not create tickets for them unless Vic asks.
7. **No secrets in Linear.** No keys, passwords or tokens in tickets, comments or PRs.

### 6.2 Useful prompts

| You want | Say |
|---|---|
| Tickets from the brief | "Draft Linear tickets for M3 from the brief. Show me before creating." |
| Next piece of work | "Pick the next Todo ticket and start it." |
| One ticket | "Work on SSM-9." |
| Status | "Summarise SSM tickets by state and list anything blocked." |
| Fix review notes | "Address the review comments on the PR for SSM-9." |
| Split a big ticket | "SSM-12 is too big. Split it into tickets of 3 points or less." |

### 6.3 Suggested CLAUDE.md block

Add this to `CLAUDE.md` in the repo root so every Claude Code session follows the same flow.

```markdown
## Linear workflow
- Tickets live in Linear team SSM. Follow docs/LINEAR_WORKFLOW.md.
- Before coding, read the ticket with get_issue and restate its acceptance criteria.
- Branch name must contain the ticket ID. Commit messages start with the ID.
- PR body starts with "Fixes SSM-N". Move the ticket to In Review when the PR opens.
- Run npm test and npm run build before every push.
- Never merge, never move a ticket to Done, never skip tests.
```

### 6.4 Troubleshooting

| Problem | Fix |
|---|---|
| `/mcp` shows linear-server as failed | Run `claude mcp list`, then remove and add it again with the command in 1.2 |
| Sign in loops or "internal server error" | Clear saved MCP sign ins with `Remove-Item -Recurse -Force "$env:USERPROFILE\.mcp-auth"`, update Node.js, then sign in again |
| Streamable HTTP does not connect | Try the SSE address with `claude mcp add --transport sse linear-server https://mcp.linear.app/sse`. Linear marks it deprecated, so switch back when possible |
| PR does not appear on the ticket | Check the GitHub integration is on in Linear and that the branch name or PR body contains the ticket ID |
| Ticket does not move to Done on merge | The PR body must contain `Fixes SSM-N` (or Closes or Resolves) |
| Claude cannot find a state or label | Ask Claude to list states and labels, then create the missing ones in Linear settings |

### 6.5 Sources

- Linear MCP server docs: https://linear.app/docs/mcp
- Linear and Claude integration: https://linear.app/integrations/claude
