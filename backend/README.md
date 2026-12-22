# CONTEXT backend
Use a separate virtual environment for the local API. From the repository root in a second PowerShell terminal run

    Set-Location backend
    python -m venv .venv
    .\.venv\Scripts\python.exe -m pip install -r requirements.txt
    .\.venv\Scripts\python.exe -m unittest -v
    .\.venv\Scripts\python.exe -m uvicorn main:app --reload

Visit http://127.0.0.1:8000/docs and try POST /api/inspect-image with a still photo.
For subsequent runs only the last command is needed inside backend.

The server uses local copies of the validation diagnostics and illustrative challenge examples. History remains in the browser. Keep React in demo mode for sample predictions. To check the live research connection set VITE_DEMO_MODE=false and VITE_API_BASE_URL=http://127.0.0.1:8000 in frontend/.env.local, restart Vite and open Research. The frontend treats model_loaded=false as unavailable. Restore demo mode afterwards.

The two prediction endpoints validate form fields and intentionally return 503 until a verified CLIP encoder and the frozen Notebook 08 bundle are integrated. Never substitute challenge fixtures for predictions. Local development only.
