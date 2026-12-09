# Project Report: Hostel Management System with AWS Cloud & DevOps Automation

## 1. Project Abstract
**HostelHub** is a full-stack web application designed to modernize and automate hostel administration for educational institutions. Built using the MERN-aligned stack (**React**, **Node.js**, **Express.js**, **MongoDB Atlas**) and deployed with containerized **Docker** services, a **Jenkins CI/CD** pipeline, and **AWS Cloud Infrastructure** (EC2, ECR, S3, IAM, VPC, Security Groups, CloudWatch, and Systems Manager), the platform replaces manual registers with a secure, role-based digital workspace for Administrators and Students.

---

## 2. Problem Statement
Traditional hostel operations rely on paper ledgers and disconnected spreadsheets for student admissions, room allocation, daily roll calls, and monthly fee tracking. This causes room over-allocation errors, slow fee reconciliation, lack of real-time occupancy visibility, and no self-service portal for students.

---

## 3. Project Objectives
- Digitize student records, room inventory, daily attendance, and monthly fee tracking.
- Enforce strict room capacity rules atomically so rooms cannot be over-allocated.
- Provide role-based access control (**Admin** and **Student**) secured with JWT and bcrypt.
- Automate build, test, containerization, and AWS EC2 deployment using GitHub Webhooks and Jenkins.
- Monitor infrastructure health and container logs with AWS CloudWatch.

---

## 4. Existing System vs. Proposed System

| Aspect | Existing System | Proposed System (HostelHub) |
| :--- | :--- | :--- |
| **Record Storage** | Paper registers / local Excel sheets | Cloud-hosted MongoDB Atlas + private AWS S3 documents |
| **Room Allocation** | Manual tracking prone to double-booking | Atomic capacity validation (`occupiedCount < capacity`) |
| **Student Access** | Must visit hostel office for updates | Self-service Student Portal for room, attendance, and fees |
| **Deployment** | Manual server setup and downtime | Automated Jenkins CI/CD -> AWS ECR -> EC2 via SSM |
| **Observability** | Reactive manual checks | Automated `/api/health` checks & AWS CloudWatch metrics/logs |

---

## 5. Software & Hardware Requirements

### Software Requirements
- **Frontend**: React 18, Vite 6, Tailwind CSS 3, React Router 7, Recharts, Axios
- **Backend**: Node.js 20+ (verified on v24.18.0), Express.js 4, Mongoose 8, JWT, bcryptjs, AWS SDK v3
- **Database**: MongoDB Atlas (M0 Free Tier or higher)
- **DevOps & Cloud**: Git, GitHub, Docker, Docker Compose, Jenkins, Nginx, AWS (EC2, ECR, S3, IAM, VPC, CloudWatch, SSM)
- **Testing**: Jest, Supertest, `mongodb-memory-server`, Vitest, React Testing Library

### Hardware Requirements (Minimum)
- **Developer Workstation**: 4-core CPU, 8 GB RAM, 10 GB free disk space
- **AWS Cloud EC2 App Server**: `t3.micro` / `t2.micro` (1–2 vCPU, 1 GB RAM, 20 GB EBS gp3)
- **Jenkins CI/CD Server**: `t3.small` (2 vCPU, 2 GB RAM) recommended for concurrent Docker builds

---

## 6. System Architecture
See [docs/architecture.md](architecture.md) for the complete architecture diagram, network security layout, and AWS component breakdown.

---

## 7. Database Design (MongoDB Collections)
1. **`users`**: `name`, `email` (unique), `password` (bcrypt hash), `role` (`admin` | `student`), `studentProfile` (ObjectId ref `Student`).
2. **`rooms`**: `roomNumber` (unique), `block`, `floor`, `type`, `capacity`, `occupiedCount`, `monthlyFee`, `amenities`, `status` (`available` | `full` | `maintenance`).
3. **`students`**: `user` (ref `User`), `rollNumber` (unique), `name`, `email` (unique), `phone`, `department`, `year`, `guardianName`, `guardianPhone`, `address`, `room` (ref `Room`), `documentKey` (S3 key), `admissionDate`, `status`.
4. **`attendances`**: `student` (ref `Student`), `date` (`YYYY-MM-DD`), `status` (`present` | `absent` | `leave`), `remarks`, `markedBy` (ref `User`). Unique index on `{ student, date }`.
5. **`feepayments`**: `student` (ref `Student`), `month`, `year`, `amount`, `paidAmount`, `dueDate`, `paidDate`, `status` (`paid` | `pending` | `partial`), `paymentMethod`, `transactionId`, `receiptKey`, `recordedBy`. Unique index on `{ student, month, year }`.

---

## 8. Module Descriptions
- **Authentication & RBAC Module**: JWT signing/verification, bcrypt hashing, public student registration, one-time initial admin bootstrap, and role/ownership middleware.
- **Admin Dashboard Module**: Real-time MongoDB aggregations for total students, available/occupied rooms, fee billed/collected/pending trends, and daily attendance charts.
- **Student Management Module**: Full CRUD with live search, status filtering, modal inspection, and automatic linking to Student login accounts.
- **Room Management Module**: Room CRUD, occupancy progress bars, capacity-enforced allocation, inter-room transfers, and safe deallocation.
- **Attendance Management Module**: Date-based roll call with idempotent bulk upsert and per-student percentage reports.
- **Fee Management Module**: Monthly fee billing, partial/full payment updates, status auto-calculation, and collection summaries.
- **Student Portal Module**: Dedicated student view displaying personal profile, allocated room & amenities, attendance rate & history, fee payment ledger, and S3 document pre-signed upload/download.

---

## 9. AWS Services Explanation
- **EC2**: Hosts containerized frontend and backend services.
- **ECR**: Stores private versioned Docker images built by Jenkins.
- **S3**: Private encrypted storage for student ID proofs accessed via pre-signed URLs.
- **IAM**: Grants EC2 and Jenkins least-privilege access without hardcoding static AWS keys.
- **VPC & Security Groups**: Controls network ingress/egress (`80/443` public, `22` restricted or replaced by SSM).
- **CloudWatch**: Collects CPU/memory/disk metrics, container logs, and triggers operational alarms.
- **Systems Manager (SSM)**: Executes secure remote deployments from Jenkins to EC2 (`AWS-RunShellScript`).

---

## 10. DevOps Workflow
1. Developer pushes code to GitHub -> GitHub Webhook triggers Jenkins.
2. Jenkins installs dependencies and executes backend Jest/Supertest + frontend Vitest suites.
3. Jenkins builds frontend and backend Docker images and runs `vite build`.
4. Jenkins pushes tagged images to AWS ECR.
5. Jenkins sends an SSM command to EC2 to pull latest images, restart containers with Docker Compose, and verify `http://localhost/api/health`.

---

## 11. Testing Results (Verified Locally)
- **Backend Automated Tests (`backend/npm test`)**:
  - **3 test suites passed, 12 tests passed** (`auth.test.js`, `studentRoom.test.js`, `attendanceFeeDashboardPortal.test.js`) against `mongodb-memory-server` (MongoDB 6.0.19).
  - Verified `/api/health`, bcrypt hashing, JWT auth, RBAC enforcement (401/403), student CRUD & search, atomic room capacity limits, room transfer & deletion guards, attendance upsert & reports, fee partial/paid lifecycle, live dashboard aggregations, and student portal isolation.
- **Frontend Component Tests & Production Build (`frontend/npm test` & `npm run build`)**:
  - **1 test file passed, 4 tests passed** (`src/tests/App.test.jsx`) via Vitest + React Testing Library.
  - Verified login/registration form validation, AdminDashboard live metrics rendering, and StudentPortal rendering.
  - Vite production bundle built cleanly (`dist/index.html` and hashed CSS/JS assets).
- **Not Executed Locally**: Live Docker container builds (`docker` CLI not installed in local workstation environment) and live AWS/Jenkins/MongoDB Atlas deployment (requires user AWS/GitHub/Atlas credentials).

---

## 12. Screenshots Checklist (For Final Submission)
- [ ] Login & Registration pages (desktop and mobile view)
- [ ] Admin Dashboard showing live stat cards and Recharts graphs
- [ ] Student Management table with search & Add/Edit modal
- [ ] Room Management cards showing occupancy bars & Allocate Room modal
- [ ] Daily Attendance roll call & Attendance Percentage report
- [ ] Fee Management summary cards & payment table
- [ ] Student Portal showing allocated room, attendance, and fee status
- [ ] GitHub repository & Webhook delivery success (`200 OK`)
- [ ] Jenkins Pipeline Stage View showing all stages green
- [ ] AWS ECR repositories with pushed image tags
- [ ] AWS EC2 running instance + CloudWatch metrics/logs dashboard
- [ ] Public AWS-hosted URL loading the live application

---

## 13. Conclusion & Future Enhancements
HostelHub delivers an end-to-end, database-driven Hostel Management System paired with production DevOps automation and cloud monitoring.

**Future Enhancements**:
- Online payment gateway integration (Razorpay / Stripe webhooks) for instant student fee payments.
- Automated email/SMS alerts (AWS SES / SNS) for fee due reminders and absence notifications.
- Hostel mess/meal management and maintenance complaint ticketing module.
- Terraform / AWS CDK Infrastructure-as-Code templates for one-command AWS provisioning.
