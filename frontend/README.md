# CONTEXT. — React frontend

Open the extracted folder in VS Code. Use Node.js 24. In PowerShell run:

    npm.cmd ci
    npm.cmd run dev

Open the local URL printed by Vite. Stop with Ctrl+C.
For a local production preview run npm.cmd run build then npm.cmd run preview.
To check types run npx.cmd tsc --noEmit.

Demo mode uses local fixtures. Use the sample selector in Investigate. The challenge photos and scores are illustrative. Research shows the supplied validation diagnostics. The app stores saved cases in this browser.

For live mode copy .env.example to .env.local, set VITE_DEMO_MODE=false and restart Vite. The Python server and weights are separate. See src/services/api.ts, src/services/validators.ts and src/types/api.ts for endpoint contracts. Enable CORS for the Vite origin on the API. Validate the CLIP encoder against stored reference vectors before scoring uploads.
