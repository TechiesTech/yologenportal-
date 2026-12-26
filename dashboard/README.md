# Dashboard

React, TypeScript, Vite, and Tailwind CSS frontend for the YOLO Recruitment Portal.

## Run locally

```powershell
npm install
npm run dev
```

Set `VITE_API_URL` in a dashboard `.env` file when the API is not at `http://localhost:8000`.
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
