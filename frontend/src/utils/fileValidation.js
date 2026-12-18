
export const MAX_IMAGE_SIZE = 5 * 1024 * 1024

export const SUPPORTED_IMAGE_TYPES = Object.freeze([
  'image/jpeg',
  'image/png',
  'image/webp',
])

export const SUPPORTED_IMAGE_EXTENSIONS = Object.freeze([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
])

export const IMAGE_ACCEPT = [
  ...SUPPORTED_IMAGE_TYPES,
  ...SUPPORTED_IMAGE_EXTENSIONS,
].join(',')

const EXTENSIONS_BY_TYPE = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
}

export function getFileExtension(fileName) {
  if (typeof fileName !== 'string') {
    return ''
  }

  const lastDotIndex = fileName.lastIndexOf('.')

  if (lastDotIndex <= 0) {
    return ''
  }

  return fileName.slice(lastDotIndex).toLowerCase()
}

export function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) {
    return 'Unknown size'
  }

  if (bytes === 0) {
    return '0 B'
  }

  if (bytes < 1024) {
    return `${bytes} B`
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(2)} KB`
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function invalidResult(code, message) {
  return {
    valid: false,
    code,
    message,
  }
}

export function validateImageFile(file) {
  if (!file) {
    return invalidResult(
      'FILE_REQUIRED',
      'Please select a room image.'
    )
  }

  if (
    typeof File === 'undefined' ||
    !(file instanceof File)
  ) {
    return invalidResult(
      'INVALID_FILE',
      'Please select a valid image file.'
    )
  }

  if (file.size === 0) {
    return invalidResult(
      'EMPTY_FILE',
      'The selected image is empty. Please choose another image.'
    )
  }

  if (file.size > MAX_IMAGE_SIZE) {
    return invalidResult(
      'FILE_TOO_LARGE',
      'The image must be 5 MB or smaller.'
    )
  }

  const contentType = file.type.toLowerCase()

  if (!SUPPORTED_IMAGE_TYPES.includes(contentType)) {
    return invalidResult(
      'UNSUPPORTED_IMAGE_TYPE',
      'Please select a JPEG, PNG or WebP image.'
    )
  }

  const extension = getFileExtension(file.name)

  if (!SUPPORTED_IMAGE_EXTENSIONS.includes(extension)) {
    return invalidResult(
      'UNSUPPORTED_FILE_EXTENSION',
      'Supported file extensions are JPG, JPEG, PNG and WebP.'
    )
  }

  if (
    !EXTENSIONS_BY_TYPE[contentType].includes(extension)
  ) {
    return invalidResult(
      'FILE_TYPE_MISMATCH',
      'The file extension does not match the image type.'
    )
  }

  return {
    valid: true,
    code: null,
    message: null,
  }
}

export function createUploadMetadata(file) {
  const validation = validateImageFile(file)

  if (!validation.valid) {
    const error = new Error(validation.message)

    error.name = 'FileValidationError'
    error.code = validation.code

    throw error
  }

  return {
    file_name: file.name,
    content_type: file.type,
    file_size: file.size,
  }
}

/**
 * Checks whether the browser can decode
 * the selected image successfully.
 */
export async function validateImageReadability(file) {
  const validation = validateImageFile(file)

  if (!validation.valid) {
    return validation
  }

  let objectUrl = null

  try {
    objectUrl = URL.createObjectURL(file)

    const image = new Image()

    image.src = objectUrl

    await image.decode()

    const width = image.naturalWidth
    const height = image.naturalHeight

    if (width <= 0 || height <= 0) {
      return {
        valid: false,
        code: 'INVALID_IMAGE_DIMENSIONS',
        message:
          'The selected image has invalid dimensions.',
      }
    }

    return {
      valid: true,
      code: null,
      message: null,
      width,
      height,
    }
  } catch {
    return {
      valid: false,
      code: 'UNREADABLE_IMAGE',
      message:
        'This image could not be opened. Please select a valid, undamaged image.',
    }
  } finally {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl)
    }
  }
}

/**
 * Performs complete client-side image
 * validation before accepting a file.
 */
export async function validateRoomImage(file) {
  return validateImageReadability(file)
}
