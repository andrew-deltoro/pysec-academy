# PySEC Academy

**A browser based platform that teaches Python to cybersecurity practitioners and teaches them to *think* not just type.**

🔗 **Live demo:** `https://<your-site>.netlify.app`

Most security professionals cannot code. PySEC Academy is a self contained learning environment built to close that gap. It offers short security flavored Python labs like hashing and integrity, log triage with regex, layered payload decoding, HTTP recon and building tooling on Supabase. It runs real Python in the browser. It checks your actual code. Most importantly it is structured around cognitive apprenticeship so learners reason their way to a solution instead of being handed one.

---

## Features

- **Real Python in the browser.** Labs execute via Pyodide which is CPython compiled to WebAssembly so learners get instant Run and Check feedback with no install.
- **Two lab types.** Standard library labs run in the browser. Labs that need the network or a database like HTTP recon and Supabase run in the user's own IDE and are clearly flagged.
- **AI generated labs.** A self guided mode generates a full lesson on any topic the user types. It is produced by Claude through a server side proxy.
- **Accounts and per user progress.** Email and password auth with progress synced to Postgres and protected by row level security.
- **A deliberate learning arc per lab.** Motivation then reason it through from intuition then commit your own approach then the expert plan then do it then a plain English wrap up of what your code did.
- **In app coaching.** Progressive hints, a staged code checker, curated references and an AI tutor.

## Architecture

```
Browser (static single page app on Netlify)
├── Pyodide (WASM)          -> runs learner Python locally with no backend
├── Supabase JS client       -> auth and per user progress (Postgres plus RLS)
└── fetch -> Supabase Edge Function (Deno)
                              -> holds the Anthropic API key SERVER SIDE
                              -> validates the caller is a signed in user
                              -> relays lab generation and tutor calls to Claude
```

## Security design (the interesting part)

This project is small but the security decisions are the point.

- **Secrets never touch the browser.** The Anthropic API key can spend money so it lives only as a Supabase Edge Function secret. The browser calls the function. The function calls Claude. A key in front end code is visible to anyone who views source so it is not there.
- **Knowing which keys are actually secret.** Supabase's publishable key is designed to be public and is safe in the browser. The secret key bypasses row level security and stays server side. Confusing the two is a common real world breach. Here they are kept in their correct places.
- **Row level security is load bearing.** The moment other users' data lives in the database RLS is not optional. Policies scope every read and write to `auth.uid() = user_id` so no user can ever see another's data. RLS defaults to deny. Access is granted back deliberately.
- **The AI proxy is gated and bounded.** Only signed in users can invoke the tutor because the function validates the JWT. An origin allow list turns away other sites. An upstream spend cap is the final backstop. Defense in depth.

## Tech stack

Vanilla HTML and CSS and JS · [Pyodide](https://pyodide.org) · [Supabase](https://supabase.com) for Postgres and Auth and Edge Functions · [CodeMirror](https://codemirror.net) · Netlify · [Anthropic API](https://docs.claude.com)

## Repository layout

```
index.html                                 # the entire single page app
supabase/functions/claude-tutor/index.ts   # Deno Edge Function (AI proxy with no secrets in code)
supabase/progress-setup.sql                # progress table plus row level security policies
```

## Running it yourself

1. Create a Supabase project. In the SQL editor run `supabase/progress-setup.sql`.
2. Deploy the `claude-tutor` Edge Function and set its `ANTHROPIC_API_KEY` secret. Get a key at console.anthropic.com and set a spend cap.
3. Serve `index.html`. Netlify drag and drop works. Open it and enter your Supabase Project URL plus publishable key via the in app connection settings.

> No secret keys are stored in this repository. The app reads its public connection values at runtime and all privileged keys live server side as environment secrets.

## Notes

This is a personal learning project. It is a single file JAMstack app kept deliberately simple to match its deployment with no build step and drag to deploy. The goal was to ship something real end to end. Front end. Authentication. Authorization. A serverless backend. And a genuinely thought through pedagogy.
