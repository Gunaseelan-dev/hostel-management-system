# Hostel Management System (HostelHub) — AWS Cloud & DevOps Automation

A full-stack, production-style Hostel Management System built with **React**, **Tailwind CSS**, **Node.js**, **Express.js**, **MongoDB Atlas**, **Docker**, **Jenkins CI/CD**, and **AWS Cloud Services** (EC2, ECR, S3, IAM, VPC, Security Groups, CloudWatch, and Systems Manager).

---

## Project Structure

```text
hostel-management-system/
├── backend/                  # Express REST API, Mongoose models, Jest/Supertest suite
│   ├── config/               # Env validation, MongoDB connector, S3 pre-signed URLs, seed script
│   ├── controllers/          # Auth, Dashboard, Student, Room, Attendance, Fee, Portal
│   ├── middleware/           # JWT protect, RBAC authorize, express-validator, error handler
│   ├── models/               # User, Student, Room, Attendance, FeePayment
│   ├── routes/               # /api/auth, /api/students, /api/rooms, /api/attendance, /api/fees, /api/dashboard, /api/portal
│   ├── tests/                # Auth, RBAC, CRUD, capacity allocation, and integration tests
│   ├── Dockerfile
│   └── package.json
├── frontend/                 # React + Vite + Tailwind CSS + Recharts SPA
│   ├── src/
│   │   ├── api/              # Axios client with JWT interceptor
│   │   ├── components/       # Responsive Layout, Sidebar, Modal, StatCard, ProtectedRoute
│   │   ├── context/          # AuthContext, ToastContext
│   │   ├── pages/            # Login, Register, Admin Dashboard/CRUD, Student Portal
│   │   └── tests/            # Vitest + React Testing Library component tests
│   ├── nginx.conf
│   ├── Dockerfile
│   └── package.json
├── deploy/                   # EC2 bootstrap script, systemd unit, CloudWatch config, IAM policies, SSL Nginx
├── docs/                     # architecture.md, deployment.md, project-report.md
├── docker-compose.yml        # Local multi-container build & run
├── docker-compose.prod.yml   # Production ECR-backed EC2 deployment
├── Jenkinsfile               # Automated CI/CD pipeline
├── .env.example
└── .gitignore
```

---

## Quick Start (Local Development)

### 1. Configure Environment Variables
Run from the **project root**:
```bash
cp .env.example .env
```
Edit `.env` and fill in your `MONGO_URI` (MongoDB Atlas connection string) and a strong random `JWT_SECRET`.

### 2. Install & Test Backend
Run inside `backend/`:
```bash
cd backend
npm install
npm test
```
Optional seed (populates an initial Admin, sample rooms, and a demo student in MongoDB Atlas):
```bash
npm run seed
```
Start backend API (`http://localhost:5000`):
```bash
npm run dev
```

### 3. Install, Test & Run Frontend
Run inside `frontend/` (in a second terminal):
```bash
cd frontend
npm install
npm test
npm run dev
```
Open `http://localhost:5173` in your browser. Vite automatically proxies `/api` requests to `http://localhost:5000`.

---

## Running with Docker & Docker Compose

Run from the **project root** (requires Docker Desktop or Docker Engine + `.env` file):
```bash
docker compose up --build -d
```
Verify container health:
```bash
docker compose ps
curl http://localhost/api/health
```
Access the application at `http://localhost`.

---

## Documentation Index
- [System & AWS Architecture](docs/architecture.md)
- [Step-by-Step AWS & Jenkins Deployment Guide](docs/deployment.md)
- [Complete Project Report](docs/project-report.md)
