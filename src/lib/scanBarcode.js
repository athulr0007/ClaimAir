// Loaded only when someone scans: the barcode reader is about 1 MB. It runs in the browser,
// so the photo never leaves the device.
import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader'
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'

prepareZXingModule({ overrides: { locateFile: (path, prefix) => (path.endsWith('.wasm') ? wasmUrl : prefix + path) } })

export const barcodeTexts = async (file) => {
  const found = await readBarcodes(file, { formats: ['PDF417', 'Aztec', 'QRCode', 'DataMatrix'], tryHarder: true, maxNumberOfSymbols: 4 })
  return found.map(code => code.text)
}
