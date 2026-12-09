# System & AWS Cloud Architecture

## 1. High-Level Architecture Diagram

```mermaid
flowchart LR
    Dev["Developer (Git Push)"] --> GH["GitHub Repository"]
    GH -->|Webhook| Jenkins["Jenkins CI/CD Server"]
    Jenkins -->|"1. npm ci & Automated Tests"| Test["Jest + Supertest & Vitest"]
    Test -->|"2. Docker Build"| ECR["AWS ECR (hostel-frontend & hostel-backend)"]
    ECR -->|"3. Pull Latest Images via IAM Role"| EC2["AWS EC2 (Docker Compose + Systemd)"]
    EC2 --> Nginx["Nginx Reverse Proxy (HTTPS / Port 443)"]
    Nginx -->|"/"| FE["Frontend Container (React SPA)"]
    Nginx -->|"/api/*"| BE["Backend Container (Node.js / Express REST API)"]
    BE -->|TLS| Atlas["MongoDB Atlas"]
    BE -->|IAM Role + Pre-signed URLs| S3["AWS S3 (Private Student Docs Bucket)"]
    EC2 -->|CloudWatch Agent| CW["AWS CloudWatch (Metrics, Logs & Alarms)"]
    Jenkins -->|"4. Trigger Remote Deploy"| SSM["AWS Systems Manager (SSM)"]
    SSM --> EC2
```

---

## 2. Component Explanation

1. **Developer & GitHub**:
   - Application source code, Dockerfiles, `Jenkinsfile`, and deployment configs live in GitHub (`main` and feature branches).
   - Pushing to `main` fires a GitHub Webhook to Jenkins.
2. **Jenkins CI/CD Pipeline (`Jenkinsfile`)**:
   - Checks out code, runs backend tests (`npm test` with `mongodb-memory-server`) and frontend tests + build (`vitest` + `vite build`).
   - Builds versioned Docker images tagged with `${BUILD_NUMBER}` and `latest`, authenticates to Amazon ECR using IAM Role credentials, and pushes both images.
   - Uses **AWS Systems Manager (`aws ssm send-command`)** to deploy to EC2 without opening SSH to the world, then verifies `/api/health`.
3. **Amazon ECR**:
   - Stores private Docker images (`hostel-backend` and `hostel-frontend`) with image vulnerability scanning on push.
4. **Amazon VPC & Security Groups**:
   - **App EC2 Security Group**: Allows inbound `80` (HTTP redirect), `443` (HTTPS) from `0.0.0.0/0`; restricts `22` (SSH) to admin IP only (or disabled completely when using SSM Session Manager).
   - **Jenkins EC2 Security Group**: Allows inbound `8080` from GitHub Webhook IPs / admin IP only.
5. **Amazon EC2 & Docker Compose**:
   - Hosts `hostel-frontend` (Nginx serving static React bundle + proxying `/api`) and `hostel-backend` (Node.js/Express API) on a private Docker bridge network (`hostel-net`).
   - Managed by `deploy/hostel-app.service` (`systemd`) and `restart: unless-stopped` for automatic recovery after EC2 reboots.
6. **MongoDB Atlas**:
   - Managed cloud MongoDB cluster accessed over TLS (`mongodb+srv://...`) using least-privilege database user credentials stored only in EC2 `.env`.
7. **Amazon S3**:
   - Private encrypted bucket (`Block Public Access` ON) storing student ID proof documents. The backend uses its **EC2 IAM Instance Profile** to generate 5-minute pre-signed PUT/GET URLs so files never pass through unauthenticated endpoints and AWS keys are never hardcoded.
8. **Amazon CloudWatch**:
   - CloudWatch Agent (`deploy/cloudwatch-agent-config.json`) streams EC2 CPU/memory/disk metrics, `/var/log/syslog`, and Docker container JSON logs to CloudWatch Logs. Alarms alert on high CPU, status check failures, and container downtime.

---

## 3. Cost-Conscious AWS Notes & Potential Charges

- **Free Tier Eligible (within limits)**:
  - `t2.micro` / `t3.micro` EC2 (750 hrs/month for 12 months on new accounts).
  - MongoDB Atlas `M0` Shared Cluster (512 MB storage, free).
  - AWS S3 (5 GB standard storage Free Tier).
  - AWS Systems Manager Session Manager & Run Command (free for standard EC2 instances).
- **Services that may incur charges**:
  - **EC2 compute & EBS storage** beyond Free Tier hours/30 GB EBS.
  - **Amazon ECR** storage beyond 500 MB/month (enable ECR Lifecycle Policies to keep only the last 5–10 images).
  - **CloudWatch** custom metrics/log ingestion beyond 5 GB/month free tier.
  - **Avoided paid services**: Instead of an AWS Application Load Balancer (~$16–20/month) or NAT Gateway (~$32/month), this architecture uses an Nginx reverse proxy with Let's Encrypt HTTPS directly on EC2 in a public subnet.
