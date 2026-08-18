/**
 * File loading utilities for 3D assets (GLTF, GLB, FBX).
 */

/**
 * Supported 3D file extensions.
 */
export const SUPPORTED_3D_FORMATS = ['.glb', '.gltf', '.fbx']
export const SUPPORTED_IMAGE_FORMATS = ['.png', '.jpg', '.jpeg', '.webp', '.tga', '.hdr']

/**
 * Validate if a file has a supported 3D format.
 * @param {File} file - The file to validate
 * @returns {boolean}
 */
export function isSupported3DFile(file) {
  const ext = '.' + file.name.split('.').pop().toLowerCase()
  return SUPPORTED_3D_FORMATS.includes(ext)
}

/**
 * Validate if a file is a supported image format.
 * @param {File} file - The file to validate
 * @returns {boolean}
 */
export function isSupportedImageFile(file) {
  const ext = '.' + file.name.split('.').pop().toLowerCase()
  return SUPPORTED_IMAGE_FORMATS.includes(ext)
}

/**
 * Create an Object URL from a File for use with Three.js loaders.
 * @param {File} file - The file to create a URL for
 * @returns {string} Object URL
 */
export function createObjectURL(file) {
  const ext = file.name.split('.').pop().toLowerCase()
  return URL.createObjectURL(file) + '#' + ext
}

/**
 * Revoke a previously created Object URL to free memory.
 * @param {string} url - The Object URL to revoke
 */
export function revokeObjectURL(url) {
  if (url && url.startsWith('blob:')) {
    URL.revokeObjectURL(url)
  }
}

/**
 * Read a file as an ArrayBuffer (useful for GLB binary files).
 * @param {File} file - The file to read
 * @returns {Promise<ArrayBuffer>}
 */
export function readFileAsArrayBuffer(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => resolve(e.target.result)
    reader.onerror = reject
    reader.readAsArrayBuffer(file)
  })
}

/**
 * Read a file as a Data URL (base64 encoded).
 * @param {File} file - The file to read
 * @returns {Promise<string>}
 */
export function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => resolve(e.target.result)
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

/**
 * Handle drag-and-drop file upload for 3D models.
 * Returns a list of file objects with their URLs.
 * @param {DragEvent} event - The drop event
 * @returns {Array<{ file: File, url: string, name: string, type: string }>}
 */
export function handleFileDrop(event) {
  event.preventDefault()
  event.stopPropagation()

  const files = Array.from(event.dataTransfer?.files || [])
  const results = []

  for (const file of files) {
    if (isSupported3DFile(file)) {
      results.push({
        file,
        url: createObjectURL(file),
        name: file.name.replace(/\.[^/.]+$/, ''),
        type: '3d',
      })
    } else if (isSupportedImageFile(file)) {
      results.push({
        file,
        url: createObjectURL(file),
        name: file.name.replace(/\.[^/.]+$/, ''),
        type: 'image',
      })
    }
  }

  return results
}

/**
 * Open a file picker for 3D model upload.
 * @param {boolean} multiple - Allow multiple file selection
 * @returns {Promise<Array<{ file: File, url: string, name: string }>>}
 */
export function openModelFilePicker(multiple = false) {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = SUPPORTED_3D_FORMATS.join(',')
    input.multiple = multiple

    input.onchange = (e) => {
      const files = Array.from(e.target.files || [])
      const results = files
        .filter(isSupported3DFile)
        .map((file) => ({
          file,
          url: createObjectURL(file),
          name: file.name.replace(/\.[^/.]+$/, ''),
        }))
      resolve(results)
    }
    input.click()
  })
}
