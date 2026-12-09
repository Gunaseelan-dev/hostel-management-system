# Step-by-Step AWS, Docker & Jenkins Deployment Guide

## Prerequisites
- A GitHub account and repository containing this codebase.
- A MongoDB Atlas account (M0 Free Tier cluster).
- An AWS account with permissions to create IAM roles, S3 buckets, ECR repositories, EC2 instances, and CloudWatch alarms.

---

## Step 1: GitHub Repository Setup (Local Machine)
Run from the project root (`d:\Hotelmanagement_devops`):
```bash
git init
git add .
git commit -m "feat: initial Hostel Management System with Docker, Jenkins, and AWS configs"
git branch -M main
git remote add origin https://github.com/<your-username>/hostel-management-system.git
git push -u origin main
```
Ensure `.env` is **never** committed (it is excluded in `.gitignore`).

---

## Step 2: Automated AWS Base Provisioning (or Manual Console Steps 3–6)
You can provision the **S3 bucket**, **ECR repositories** (with 5-image lifecycle cleanup), **IAM Roles/Instance Profiles** (`HostelAppEC2Profile`, `HostelJenkinsEC2Profile`), and **Security Groups** (`hostel-app-sg`, `hostel-jenkins-sg`) in one command inside **AWS CloudShell**:
```bash
git clone https://github.com/<your-username>/hostel-management-system.git
cd hostel-management-system
export AWS_REGION=ap-south-1
bash deploy/aws-provision.sh
```
Or follow Steps 3–6 below manually in the AWS Console.

---

## Step 2b: MongoDB Atlas Configuration
1. Sign in to **MongoDB Atlas** and create an **M0 Free Tier** cluster.
2. Under **Database Access**, create a database user (e.g., `hostel_app`) with `readWrite` permission on `hostel_db`.
3. Under **Network Access**, allow the EC2 Elastic IP (or `0.0.0.0/0` during initial testing, then restrict to your EC2 public IP).
4. Copy the SRV connection string for `.env` (`MONGO_URI`).

---

## Step 3: AWS S3 Bucket Setup
1. Open **AWS Console -> S3 -> Create bucket**.
2. Name it globally uniquely (e.g., `hostelhub-docs-<account-id>`), choose your region (e.g., `ap-south-1`).
3. Keep **Block all public access** enabled and enable **Server-side encryption (SSE-S3)**.
4. Add a CORS policy on the bucket allowing `PUT` and `GET` from your app origin (`https://your-domain` or `http://<EC2_PUBLIC_IP>`).

---

## Step 4: AWS IAM Roles & Policies
### 4.1 EC2 App Server Role
1. Open **IAM -> Policies -> Create policy** using `deploy/iam-policy-ec2.json` (replace `YOUR_HOSTEL_DOCS_BUCKET` with your S3 bucket name).
2. Open **IAM -> Roles -> Create role** for **EC2**.
3. Attach:
   - Your custom S3 policy
   - `AmazonEC2ContainerRegistryReadOnly`
   - `CloudWatchAgentServerPolicy`
   - `AmazonSSMManagedInstanceCore`
4. Name the role `HostelAppEC2Role`.

### 4.2 Jenkins CI/CD Role (or IAM User if Jenkins is outside AWS)
1. Create a policy from `deploy/iam-policy-jenkins.json`.
2. Attach it to the Jenkins EC2 Instance Profile (recommended) or dedicated Jenkins IAM user.

---

## Step 5: AWS ECR Repositories
1. Open **AWS Console -> Elastic Container Registry -> Create repository**.
2. Create two **private** repositories:
   - `hostel-backend`
   - `hostel-frontend`
3. Add a Lifecycle Policy on both repositories to expire untagged/old images beyond the latest 5 images to stay within Free Tier limits.

---

## Step 6: AWS VPC, Security Groups & EC2 Launch
1. In **EC2 -> Security Groups**, create `hostel-app-sg` in your default VPC:
   - Inbound `HTTP (80)` from `0.0.0.0/0`
   - Inbound `HTTPS (443)` from `0.0.0.0/0`
   - Inbound `SSH (22)` from **My IP** only (optional if using SSM Session Manager).
2. Launch an **Ubuntu 24.04 LTS** `t3.micro` (or `t2.micro`) EC2 instance:
   - Attach IAM Instance Profile `HostelAppEC2Role`.
   - Attach security group `hostel-app-sg`.
   - Allocate and associate an **Elastic IP** so the public URL does not change on reboot.
3. Connect via **SSM Session Manager** (or SSH) and run the bootstrap script:
   ```bash
   git clone https://github.com/<your-username>/hostel-management-system.git /tmp/hms-repo
   sudo bash /tmp/hms-repo/deploy/ec2-bootstrap.sh
   cp /tmp/hms-repo/docker-compose.prod.yml /opt/hostel-management/
   cp /tmp/hms-repo/.env.example /opt/hostel-management/.env
   sudo cp /tmp/hms-repo/deploy/hostel-app.service /etc/systemd/system/
   sudo cp /tmp/hms-repo/deploy/cloudwatch-agent-config.json /opt/aws/amazon-cloudwatch-agent/etc/amazon-cloudwatch-agent.json
   ```
4. Edit `/opt/hostel-management/.env` with your real `MONGO_URI`, `JWT_SECRET`, `AWS_REGION`, `AWS_S3_BUCKET`, `ECR_REGISTRY`, and `CLIENT_URL`.
5. Enable automatic startup on reboot:
   ```bash
   sudo systemctl daemon-reload
   sudo systemctl enable hostel-app.service
   ```
6. Start CloudWatch Agent:
   ```bash
   sudo /opt/aws/amazon-cloudwatch-agent/bin/amazon-cloudwatch-agent-ctl \
     -a fetch-config -m ec2 \
     -c file:/opt/aws/amazon-cloudwatch-agent/etc/amazon-cloudwatch-agent.json -s
   ```

---

## Step 7: Optional HTTPS with Let's Encrypt
If you attach a domain name to your EC2 Elastic IP:
1. Change `frontend` port in `docker-compose.prod.yml` to `"127.0.0.1:8080:80"`.
2. Install Nginx & Certbot on the EC2 host:
   ```bash
   sudo apt-get install -y nginx certbot python3-certbot-nginx
   sudo cp /tmp/hms-repo/deploy/nginx-ssl.conf /etc/nginx/sites-available/hostel
   # Update server_name in /etc/nginx/sites-available/hostel
   sudo ln -s /etc/nginx/sites-available/hostel /etc/nginx/sites-enabled/
   sudo certbot --nginx -d your-domain.example.com
   ```

---

## Step 8: Jenkins CI/CD & GitHub Webhooks
1. Launch a second Ubuntu 24.04 EC2 instance (`t3.small` recommended for Docker builds) with IAM Instance Profile **`HostelJenkinsEC2Profile`** and security group **`hostel-jenkins-sg`** (allow port `8080` from your IP + GitHub Webhook IPs).
2. Run the automated Jenkins setup script on the Jenkins EC2 instance:
   ```bash
   git clone https://github.com/<your-username>/hostel-management-system.git /tmp/hms-repo
   sudo bash /tmp/hms-repo/deploy/jenkins-bootstrap.sh
   ```
   Open `http://<JENKINS_PUBLIC_IP>:8080`, paste the printed initial admin password, and install suggested plugins + **GitHub Integration** & **Pipeline**.
3. Add Jenkins **Secret Text** credentials matching `Jenkinsfile`:
   - `aws-region` (e.g., `ap-south-1`)
   - `aws-ecr-registry` (e.g., `<account-id>.dkr.ecr.ap-south-1.amazonaws.com`)
   - `aws-ec2-instance-id` (e.g., `i-0123456789abcdef0`)
3. Create a **Pipeline** job pointing to your GitHub repo (`Pipeline script from SCM` -> `Jenkinsfile`).
4. Enable **GitHub hook trigger for GITScm polling** in the Jenkins job configuration.
5. In GitHub Repo -> **Settings -> Webhooks -> Add webhook**:
   - Payload URL: `http://<JENKINS_PUBLIC_IP>:8080/github-webhook/`
   - Content type: `application/json`
   - Event: `Just the push event`

---

## Step 9: CloudWatch Alarms
In **AWS Console -> CloudWatch -> Alarms -> Create alarm**:
1. **High CPU Alarm**: Metric `EC2 -> Per-Instance Metrics -> CPUUtilization > 80%` for 5 minutes -> SNS email notification.
2. **Instance Status Check Alarm**: `StatusCheckFailed >= 1` for 2 consecutive 1-minute periods.
3. **Log Metric Filter (Errors)**: Create a metric filter on `/hostel-management/docker/containers` matching `ERROR` or `Failed to start` to catch deployment or runtime failures.

---

## Step 10: Final Verification & Demonstration Checklist
1. Push a small commit to GitHub `main`.
2. Confirm Jenkins triggers automatically, passes backend & frontend tests, pushes images to ECR, and succeeds in the SSM deploy stage.
3. Verify health endpoint: `curl https://<your-domain-or-ec2-ip>/api/health` returns `{"status":"ok","database":"connected"}`.
4. Open the public URL, register/bootstrap the first Admin (`Register -> First-time Admin Initialization`), add rooms & students, mark attendance, record fees, and log in as a Student to confirm the Student Portal.
5. Reboot the EC2 instance (`sudo reboot`) and confirm containers recover automatically via `hostel-app.service`.
