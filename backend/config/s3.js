const { S3Client, PutObjectCommand, GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const config = require('./env');

let s3Client = null;

const isS3Configured = () => Boolean(config.awsS3Bucket && config.awsRegion);

const getS3Client = () => {
  if (!s3Client) {
    // Uses EC2 IAM Instance Profile automatically when running on AWS EC2
    s3Client = new S3Client({ region: config.awsRegion });
  }
  return s3Client;
};

/**
 * Generates a short-lived pre-signed PUT URL for uploading a file directly to private S3.
 */
const createUploadUrl = async (key, contentType = 'application/octet-stream', expiresIn = 300) => {
  if (!isS3Configured()) {
    const err = new Error('AWS S3 bucket is not configured (set AWS_S3_BUCKET in .env)');
    err.statusCode = 503;
    throw err;
  }

  const command = new PutObjectCommand({
    Bucket: config.awsS3Bucket,
    Key: key,
    ContentType: contentType,
    ServerSideEncryption: 'AES256',
  });

  const url = await getSignedUrl(getS3Client(), command, { expiresIn });
  return { url, key };
};

/**
 * Generates a short-lived pre-signed GET URL for viewing/downloading a private S3 object.
 */
const createDownloadUrl = async (key, expiresIn = 300) => {
  if (!isS3Configured()) {
    const err = new Error('AWS S3 bucket is not configured (set AWS_S3_BUCKET in .env)');
    err.statusCode = 503;
    throw err;
  }

  const command = new GetObjectCommand({
    Bucket: config.awsS3Bucket,
    Key: key,
  });

  const url = await getSignedUrl(getS3Client(), command, { expiresIn });
  return { url, key };
};

module.exports = {
  isS3Configured,
  createUploadUrl,
  createDownloadUrl,
};
