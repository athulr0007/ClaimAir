// Gets a file the visitor picked ready for the claim pack: PDFs stay as they are, images become
// upright JPEGs of a sensible size (phone photos are huge and often stored sideways).
const LONGEST_SIDE = 2000

export const MAX_FILE_MB = 5
export const MAX_FILES = 10

/** @returns {Promise<File>} throws if the browser can't open the image */
export const prepareFile = async (file) => {
  const start = new TextDecoder('latin1').decode(await file.slice(0, 1024).arrayBuffer())
  if (start.includes('%PDF-')) return new File([file], file.name, { type: 'application/pdf' })

  const image = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const scale = Math.min(1, LONGEST_SIDE / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.width * scale))
  canvas.height = Math.max(1, Math.round(image.height * scale))
  const context = canvas.getContext('2d')
  context.fillStyle = 'white' // see-through images would otherwise turn black
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  image.close()
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.86))
  if (!blob) throw new Error('This image could not be converted')
  return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' })
}

export const saveAs = (data, name, type) => {
  const url = URL.createObjectURL(new Blob([data], { type }))
  const link = Object.assign(document.createElement('a'), { href: url, download: name })
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}
