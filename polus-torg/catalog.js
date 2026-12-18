function parseCSV(text) {
  text = text.replace(/^\uFEFF/, '').trim()
  const header = text.split(/[\r\n]/, 1)[0]
  const delimiter = [',', ';', '\t'].sort(
    (a, b) => header.split(b).length - header.split(a).length,
  )[0]
  const rows = []
  let row = [],
    field = '',
    quoted = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (ch === '"') {
      if (quoted && text[i + 1] === '"') {
        field += '"'
        i++
      } else quoted = !quoted
    } else if (!quoted && (ch === delimiter || ch === '\n' || ch === '\r')) {
      row.push(field.trim())
      field = ''
      if (ch !== delimiter) {
        rows.push(row)
        row = []
        if (ch === '\r' && text[i + 1] === '\n') i++
      }
    } else field += ch
  }
  if (quoted) throw Error('Незакрытые кавычки')
  rows.push([...row, field.trim()])
  return rows
}

function priceNumber(value) {
  const number = value.replace(/\s/g, '').replace(/₽$/, '').replace(',', '.')
  return /^\d+(\.\d{1,2})?$/.test(number) && Number.isFinite(+number)
    ? +number
    : null
}

function readTable(text) {
  const [headers, ...rows] = parseCSV(text)
  const columns = headers.map((h) => h.toLowerCase())
  if (!columns.includes('название') || !columns.includes('цена'))
    throw Error('Нет заголовков')
  const groups = new Map()
  for (const row of rows) {
    const value = (key) => row[columns.indexOf(key)] || ''
    const title = value('название')
    if (!title || value('в наличии').toLowerCase() === 'нет') continue
    const category = value('категория') || 'Другие товары'
    if (!groups.has(category)) groups.set(category, [])
    const order = Number(value('порядок') || Infinity)
    const photo = value('фото')
    groups.get(category).push({
      order: Number.isFinite(order) ? order : Infinity,
      product: [
        title,
        value('вес/объём') || value('вес'),
        priceNumber(value('цена')),
        value('состав'),
        value('белки'),
        value('жиры'),
        value('углеводы'),
        value('ккал'),
        /^https:\/\//i.test(photo) && URL.canParse(photo)
          ? new URL(photo).href
          : '',
        priceNumber(value('старая цена')),
        value('метка'),
      ],
    })
  }
  if (!rows.some((row) => row[columns.indexOf('название')]))
    throw Error('Нет доступных товаров')
  return Array.from(groups, ([name, items]) => [
    name,
    2,
    items.sort((a, b) => a.order - b.order).map((item) => item.product),
  ])
}

async function fetchCatalog(url) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 5000)
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      cache: 'no-store',
    })
    if (!response.ok) throw Error(response.status)
    return await response.text()
  } finally {
    clearTimeout(timer)
  }
}

async function loadCatalog() {
  const url = CATALOG_CSV_URL.trim()
  const key = 'polus:catalog:v1:' + url
  if (url) {
    try {
      const csv = await fetchCatalog(url)
      const categories = readTable(csv)
      const date = new Date().toISOString()
      try {
        localStorage.setItem(key, JSON.stringify({ csv, date }))
      } catch {}
      return { categories, date }
    } catch {
      try {
        const { csv, date } = JSON.parse(localStorage.getItem(key))
        return { categories: readTable(csv), date, stale: true }
      } catch {}
    }
  }
  if (location.protocol !== 'file:') {
    try {
      const local = JSON.parse(await fetchCatalog('catalog.json'))
      if (local.categories?.length)
        return { ...local, local: true, stale: !!url }
    } catch {}
  }
  return {
    ...JSON.parse(document.getElementById('offline-catalog').textContent),
    local: true,
    stale: !!url,
  }
}
