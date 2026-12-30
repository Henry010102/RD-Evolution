import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'

const s3Client = new S3Client({
  region: process.env.AWS_REGION || 'us-east-1',
  endpoint: process.env.S3_ENDPOINT || 'http://localhost:9000', // MinIO default
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY || 'minioadmin',
    secretAccessKey: process.env.S3_SECRET_KEY || 'minioadmin',
  },
  forcePathStyle: true, // Needed for MinIO
})

const BUCKET_NAME = process.env.S3_BUCKET_NAME || 'rd-evolution-files'

export async function generateUploadPresignedUrl(fileName: string, fileType: string): Promise<{ uploadUrl: string; fileKey: string }> {
  const fileKey = `files/${Date.now()}-${fileName.replace(/\s+/g, '_')}`
  const command = new PutObjectCommand({
    Bucket: BUCKET_NAME,
    Key: fileKey,
    ContentType: fileType,
  })

  const uploadUrl = await getSignedUrl(s3Client, command, { expiresIn: 900 }) // 15 mins
  return { uploadUrl, fileKey }
}

export async function generateDownloadPresignedUrl(fileKey: string): Promise<string> {
  const command = new GetObjectCommand({
    Bucket: BUCKET_NAME,
    Key: fileKey,
  })

  const downloadUrl = await getSignedUrl(s3Client, command, { expiresIn: 900 }) // 15 mins
  return downloadUrl
}

export async function deleteFileFromStorage(fileKey: string): Promise<void> {
  const command = new DeleteObjectCommand({
    Bucket: BUCKET_NAME,
    Key: fileKey,
  })
  await s3Client.send(command)
}
