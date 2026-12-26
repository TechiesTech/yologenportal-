# Dashboard

React, TypeScript, Vite, and Tailwind CSS frontend for the YOLO Recruitment Portal.

## Run locally

Start the backend in one terminal from `backend`:

```powershell
.\venv\Scripts\Activate.ps1
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

Start the dashboard in another terminal from `dashboard`:

```powershell
npm install
npm run dev -- --host 0.0.0.0
```

Open `http://localhost:5173` on this computer. For another device on the same Wi-Fi, open `http://<computer-wi-fi-ip>:5173` (find the computer's IPv4 address with `ipconfig`). Allow inbound TCP port 5173 on the computer's private-network firewall if prompted. The Vite development server proxies `/api` requests to the backend, so the API does not need to be exposed to the Wi-Fi network.

The ignored `dashboard/.env` is kept local. Leave `VITE_API_URL` blank to use the Vite proxy; set it to the API's base URL only when hosting the API separately.
Password recovery uses the backend's SMTP settings; configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, and `SMTP_PASSWORD` in `backend/.env` from `backend/.env.example`.

## Source structure

```text
src/
  app/                  Application shell, sidebar, and header
  features/
    auth/               Sign-in, account request, OTP recovery, password dialog
    dashboard/          Overview metrics and latest jobs
    employees/          Employee approvals and access management
    jobs/               Job search, editing, import, and export
    ui/                 Shared UI feedback
  shared/
    api/client.ts       Typed HTTP client for backend endpoints
    types.ts            Shared API and UI types
  main.tsx              React entry point
  tailwind.css          Tailwind CSS import
```
