/**
 * Scene serialization utilities for save/load functionality.
 */

/**
 * Export the scene to a downloadable JSON file.
 * @param {string} jsonString - The serialized scene JSON string
 * @param {string} filename - Filename for the download
 */
export function downloadSceneJSON(jsonString, filename = 'scene.json') {
  const blob = new Blob([jsonString], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

/**
 * Open a file picker dialog and read a JSON scene file.
 * @returns {Promise<string|null>} The file contents as string, or null if cancelled
 */
export function loadSceneFromFile() {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.json'
    input.onchange = (e) => {
      const file = e.target.files[0]
      if (!file) {
        resolve(null)
        return
      }
      const reader = new FileReader()
      reader.onload = (evt) => resolve(evt.target.result)
      reader.onerror = () => resolve(null)
      reader.readAsText(file)
    }
    input.click()
  })
}
