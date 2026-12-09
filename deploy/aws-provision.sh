#!/usr/bin/env bash
# AWS Resource Provisioning Script (Run in AWS CloudShell or a workstation with AWS CLI configured)
# Creates: S3 Bucket, ECR Repositories + Lifecycle Policy, IAM Roles/Instance Profiles, and Security Groups.
set -euo pipefail

AWS_REGION="${AWS_REGION:-ap-south-1}"
ACCOUNT_ID="$(aws sts get-caller-identity --query Account --output text)"
S3_BUCKET="${S3_BUCKET:-hostelhub-docs-${ACCOUNT_ID}-${AWS_REGION}}"
VPC_ID="${VPC_ID:-$(aws ec2 describe-vpcs --region "$AWS_REGION" --filters Name=isDefault,Values=true --query 'Vpcs[0].VpcId' --output text)}"

echo "Using Account: $ACCOUNT_ID | Region: $AWS_REGION | VPC: $VPC_ID"

echo "[1/5] Creating private S3 bucket: $S3_BUCKET"
if [ "$AWS_REGION" = "us-east-1" ]; then
  aws s3api create-bucket --bucket "$S3_BUCKET" --region "$AWS_REGION" || true
else
  aws s3api create-bucket --bucket "$S3_BUCKET" --region "$AWS_REGION" \
    --create-bucket-configuration LocationConstraint="$AWS_REGION" || true
fi
aws s3api put-public-access-block --bucket "$S3_BUCKET" \
  --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
aws s3api put-bucket-encryption --bucket "$S3_BUCKET" \
  --server-side-encryption-configuration '{"Rules":[{"ApplyServerSideEncryptionByDefault":{"SSEAlgorithm":"AES256"}}]}'

echo "[2/5] Creating ECR repositories..."
for repo in hostel-backend hostel-frontend; do
  aws ecr create-repository --repository-name "$repo" --region "$AWS_REGION" \
    --image-scanning-configuration scanOnPush=true || true
  aws ecr put-lifecycle-policy --repository-name "$repo" --region "$AWS_REGION" \
    --lifecycle-policy-text '{"rules":[{"rulePriority":1,"description":"Keep last 5 images","selection":{"tagStatus":"any","countType":"imageCountMoreThan","countNumber":5},"action":{"type":"expire"}}]}'
done

echo "[3/5] Creating IAM Roles and Instance Profiles..."
TRUST_POLICY='{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"ec2.amazonaws.com"},"Action":"sts:AssumeRole"}]}'

# App EC2 Role
aws iam create-role --role-name HostelAppEC2Role --assume-role-policy-document "$TRUST_POLICY" || true
aws iam attach-role-policy --role-name HostelAppEC2Role --policy-arn arn:aws:iam::aws:policy/AmazonEC2ContainerRegistryReadOnly
aws iam attach-role-policy --role-name HostelAppEC2Role --policy-arn arn:aws:iam::aws:policy/CloudWatchAgentServerPolicy
aws iam attach-role-policy --role-name HostelAppEC2Role --policy-arn arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore

S3_INLINE_POLICY="{\"Version\":\"2012-10-17\",\"Statement\":[{\"Effect\":\"Allow\",\"Action\":[\"s3:PutObject\",\"s3:GetObject\",\"s3:DeleteObject\"],\"Resource\":\"arn:aws:s3:::${S3_BUCKET}/*\"}]}"
aws iam put-role-policy --role-name HostelAppEC2Role --policy-name HostelS3DocsPolicy --policy-document "$S3_INLINE_POLICY"

aws iam create-instance-profile --instance-profile-name HostelAppEC2Profile || true
aws iam add-role-to-instance-profile --instance-profile-name HostelAppEC2Profile --role-name HostelAppEC2Role || true

# Jenkins EC2 Role
aws iam create-role --role-name HostelJenkinsEC2Role --assume-role-policy-document "$TRUST_POLICY" || true
JENKINS_POLICY=$(cat "$(dirname "$0")/iam-policy-jenkins.json")
aws iam put-role-policy --role-name HostelJenkinsEC2Role --policy-name HostelJenkinsDeployPolicy --policy-document "$JENKINS_POLICY"
aws iam create-instance-profile --instance-profile-name HostelJenkinsEC2Profile || true
aws iam add-role-to-instance-profile --instance-profile-name HostelJenkinsEC2Profile --role-name HostelJenkinsEC2Role || true

echo "[4/5] Creating Security Groups..."
APP_SG_ID=$(aws ec2 create-security-group --region "$AWS_REGION" --group-name hostel-app-sg \
  --description "Hostel Management App SG" --vpc-id "$VPC_ID" --query GroupId --output text 2>/dev/null || \
  aws ec2 describe-security-groups --region "$AWS_REGION" --filters Name=group-name,Values=hostel-app-sg Name=vpc-id,Values="$VPC_ID" --query 'SecurityGroups[0].GroupId' --output text)

aws ec2 authorize-security-group-ingress --region "$AWS_REGION" --group-id "$APP_SG_ID" --protocol tcp --port 80 --cidr 0.0.0.0/0 2>/dev/null || true
aws ec2 authorize-security-group-ingress --region "$AWS_REGION" --group-id "$APP_SG_ID" --protocol tcp --port 443 --cidr 0.0.0.0/0 2>/dev/null || true

JENKINS_SG_ID=$(aws ec2 create-security-group --region "$AWS_REGION" --group-name hostel-jenkins-sg \
  --description "Jenkins CI/CD Server SG" --vpc-id "$VPC_ID" --query GroupId --output text 2>/dev/null || \
  aws ec2 describe-security-groups --region "$AWS_REGION" --filters Name=group-name,Values=hostel-jenkins-sg Name=vpc-id,Values="$VPC_ID" --query 'SecurityGroups[0].GroupId' --output text)

echo "[5/5] Summary:"
echo "  AWS_REGION          = $AWS_REGION"
echo "  ECR_REGISTRY        = ${ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com"
echo "  AWS_S3_BUCKET       = $S3_BUCKET"
echo "  APP_SECURITY_GROUP  = $APP_SG_ID (ports 80, 443 open; use SSM instead of SSH)"
echo "  JENKINS_SG          = $JENKINS_SG_ID (restrict port 8080 to your IP & GitHub Webhook IPs)"
echo "  APP_INSTANCE_PROFILE     = HostelAppEC2Profile"
echo "  JENKINS_INSTANCE_PROFILE = HostelJenkinsEC2Profile"
