const GOOGLE_DRIVE_FILE_URL = 'https://drive.google.com/file/d/';

export function driveVideoPreviewUrl(fileId) {
  return `${GOOGLE_DRIVE_FILE_URL}${encodeURIComponent(fileId)}/preview`;
}

export function driveVideoSourceUrl(fileId) {
  return `${GOOGLE_DRIVE_FILE_URL}${encodeURIComponent(fileId)}/view`;
}
