pipeline {
    agent any

    options {
        timestamps()
        disableConcurrentBuilds()
        buildDiscarder(logRotator(numToKeepStr: '10'))
    }

    environment {
        AWS_REGION     = credentials('aws-region')       // e.g., ap-south-1
        ECR_REGISTRY   = credentials('aws-ecr-registry') // e.g., 123456789012.dkr.ecr.ap-south-1.amazonaws.com
        EC2_INSTANCE_ID = credentials('aws-ec2-instance-id') // Target EC2 instance managed by SSM
        BACKEND_IMAGE  = "${ECR_REGISTRY}/hostel-backend"
        FRONTEND_IMAGE = "${ECR_REGISTRY}/hostel-frontend"
        IMAGE_TAG      = "${env.BUILD_NUMBER}"
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Backend Install & Automated Tests') {
            steps {
                dir('backend') {
                    sh 'npm ci'
                    sh 'npm test'
                }
            }
        }

        stage('Frontend Install, Tests & Build') {
            steps {
                dir('frontend') {
                    sh 'npm ci'
                    sh 'npm test'
                    sh 'npm run build'
                }
            }
        }

        stage('Build Docker Images') {
            steps {
                sh """
                    docker build -t ${BACKEND_IMAGE}:${IMAGE_TAG} -t ${BACKEND_IMAGE}:latest ./backend
                    docker build -t ${FRONTEND_IMAGE}:${IMAGE_TAG} -t ${FRONTEND_IMAGE}:latest ./frontend
                """
            }
        }

        stage('Push Images to AWS ECR') {
            steps {
                sh """
                    aws ecr get-login-password --region ${AWS_REGION} | docker login --username AWS --password-stdin ${ECR_REGISTRY}
                    docker push ${BACKEND_IMAGE}:${IMAGE_TAG}
                    docker push ${BACKEND_IMAGE}:latest
                    docker push ${FRONTEND_IMAGE}:${IMAGE_TAG}
                    docker push ${FRONTEND_IMAGE}:latest
                """
            }
        }

        stage('Deploy to AWS EC2 via SSM') {
            steps {
                sh '''
                    node -e '
                      const fs = require("fs");
                      const region = process.env.AWS_REGION;
                      const registry = process.env.ECR_REGISTRY;
                      const tag = process.env.IMAGE_TAG;
                      const payload = {
                        commands: [
                          "set -e",
                          "cd /opt/hostel-management",
                          `aws ecr get-login-password --region ${region} | docker login --username AWS --password-stdin ${registry}`,
                          `export ECR_REGISTRY=${registry}`,
                          `export IMAGE_TAG=${tag}`,
                          "docker compose -f docker-compose.prod.yml pull",
                          "docker compose -f docker-compose.prod.yml up -d --remove-orphans",
                          "sleep 8",
                          "curl -fsS http://localhost/api/health"
                        ]
                      };
                      fs.writeFileSync("deploy_params.json", JSON.stringify(payload, null, 2));
                    '

                    CMD_ID=$(aws ssm send-command \
                        --region "${AWS_REGION}" \
                        --instance-ids "${EC2_INSTANCE_ID}" \
                        --document-name "AWS-RunShellScript" \
                        --parameters file://deploy_params.json \
                        --query "Command.CommandId" \
                        --output text)

                    echo "Triggered SSM deployment command: $CMD_ID"

                    aws ssm wait command-executed \
                        --region "${AWS_REGION}" \
                        --command-id "$CMD_ID" \
                        --instance-id "${EC2_INSTANCE_ID}"

                    STATUS=$(aws ssm get-command-invocation \
                        --region "${AWS_REGION}" \
                        --command-id "$CMD_ID" \
                        --instance-id "${EC2_INSTANCE_ID}" \
                        --query "Status" \
                        --output text)

                    echo "Deployment status: $STATUS"
                    test "$STATUS" = "Success"
                '''
            }
        }
    }

    post {
        always {
            sh 'rm -f deploy_params.json || true'
            sh 'docker image prune -f || true'
        }
        success {
            echo "Build #${env.BUILD_NUMBER} deployed successfully to AWS EC2."
        }
        failure {
            echo "Build #${env.BUILD_NUMBER} failed! Check Jenkins console & CloudWatch logs."
        }
    }
}
