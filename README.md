---
project: Todo-App-JS-Node
author: Leo Gurdian
created: Feb 4, 2026
lastUpdated: Dec 17, 2026
---

# Todo-App-JS-Node (Node + Vanilla JS)

A lightweight, multi‑user todo web app with fast inline editing, sorting, and celebratory effects.

## Web App Features
- Multi‑user registration/login with persistent sessions
- Inline edit on cards
- Status filtering (All, Active, Completed)
- Sorting by Created, Edited, Title, or Status
- Completion and edit timestamp history
- Refresh animation + confetti celebration when all items are completed
- Per‑item confetti when marking a single item complete
- Client‑side state cache with server reconciliation

## Quick Start

### Prerequisites
- Node.js v26.15.1+ (LTS)
- npm v7+
- Express.js v5.2.1

### Installation & Run

```bash
# Install dependencies
npm install

# Run both server and client
npm run dev

# Or run separately:
npm run dev:server  # Backend on http://localhost:3000
npm run dev:client  # Frontend on http://localhost:8080
```


## Browser Compatibility
- Chrome (latest)
- Edge (latest)
- Firefox (latest)
- Safari (latest)
- Opera (lastest)

## Site Map / Flow Graph
```mermaid
flowchart TD
    A[Landing / Auth Card] -->|Register| B[Account Created]
    A -->|Sign in| C[Session Active]
    C --> D[Todo Dashboard]
    D --> E[Add Todo]
    D --> F[Inline Edit Todo]
    D --> G[Mark Complete]
    D --> H[Filters & Sorting]
    G --> I[Item Confetti]
    D --> J[All Completed]
    J --> K[Global Confetti]
    D --> L[Logout]
    L --> A
```

---

## Technologies Used
- Node.js v26.15.1 (LTS)
- Express.js v5.2.1
- Vanilla JavaScript (client)
- HTML5 + CSS3
- LocalStorage + Cookies
