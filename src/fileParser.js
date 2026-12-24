const TEXT_EXT = /\.(txt|md|log|json|env|csv|xml|yaml|yml|sql|html)$/i
export const ACCEPT_FILES = '.pdf,.docx,.txt,.md,.log,.json,.env,.csv,.xml,.yaml,.yml,.sql,.html'

export async function parseUploadedFile(file) {
  if (!file) throw new Error('No file selected.')
  const name = file.name || ''

  if (/\.pdf$/i.test(name)) {
    const [pdfjs, { default: workerSrc }] = await Promise.all([
      import('pdfjs-dist'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
    ])
    pdfjs.GlobalWorkerOptions.workerSrc = workerSrc
    const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise
    const pages = []
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i)
      const content = await page.getTextContent()
      pages.push(content.items.map((it) => it.str).join(' '))
    }
    const text = pages.join('\n\n').trim()
    if (!text) throw new Error('This PDF appears to be a scanned image (no selectable text found).')
    return text
  }

  if (/\.docx$/i.test(name)) {
    const mammoth = await import('mammoth')
    const mod = mammoth.default ?? mammoth
    const { value } = await mod.extractRawText({ arrayBuffer: await file.arrayBuffer() })
    if (!value?.trim()) throw new Error('No readable text found in this DOCX file.')
    return value
  }

  if (TEXT_EXT.test(name)) return file.text()
  throw new Error(`Unsupported file type (${name.split('.').pop() || 'unknown'}). Use .pdf, .docx, or plain text formats.`)
}
