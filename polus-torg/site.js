document.addEventListener(
  'keydown',
  () => document.documentElement.classList.add('keyboard'),
  true,
)
document.addEventListener(
  'pointerdown',
  () => document.documentElement.classList.remove('keyboard'),
  true,
)
const get = (selector) => document.querySelector(selector)
const modal = get('dialog')

const make = (tag) => document.createElement(tag)
const items = new Map(),
  basket = new Map()
const quantity = (p) => basket.get(p.key) || 0
function change(p, by) {
  const count = quantity(p) + by
  if (count > 0) basket.set(p.key, count)
  else basket.delete(p.key)
  try {
    localStorage.setItem('polus:bag', JSON.stringify([...basket]))
  } catch {}
  sync()
  renderBag()
}
function sync() {
  document.querySelectorAll('.step').forEach((el) => {
    const count = quantity(el.item)
    el.children[0].hidden = el.children[1].hidden = !count
    el.children[1].textContent = count
  })
}
function step(p) {
  const el = make('div')
  el.item = p
  el.className = 'step'
  for (const by of [-1, 1]) {
    const btn = make('button')
    btn.type = 'button'
    btn.textContent = by === 1 ? '+' : '−'
    btn.ariaLabel = (by === 1 ? 'Добавить ' : 'Убрать ') + p.data[0]
    btn.onclick = () => change(p, by)
    el.append(btn)
    if (by < 0) el.append(make('span'))
  }
  return el
}
const original = JSON.parse(get('#offline-catalog').textContent).categories
function picture([title, , , , , , , , photo]) {
  const shot = make('span')
  shot.className = 'shot'
  const row = original.findIndex((g) => g[2].some((v) => v[0] === title))
  if (row >= 0) {
    const col = original[row][2].findIndex((v) => v[0] === title)
    shot.style.backgroundImage =
      'url(' + (col < 3 ? 'products' : 'more') + '.webp)'
    shot.style.backgroundPosition = (col % 3) * 50 + '% ' + row * 50 + '%'
  } else
    shot.style.background =
      'var(--paper) url(assets/180.png) center/30% no-repeat'
  if (photo) {
    const img = new Image()
    img.alt = title
    img.loading = 'lazy'
    img.referrerPolicy = 'no-referrer'
    img.onerror = () => img.remove()
    img.src = photo
    shot.append(img)
  }
  return shot
}
function card(p) {
  const [title, size, price, , , , , , , old, tag] = p.data
  const el = make('article')
  el.className = 'card'
  el.innerHTML =
    '<button><strong></strong><small></small></button><div class="buy"><div><del></del><b></b></div></div>'
  const btn = el.firstChild
  btn.prepend(picture(p.data))
  btn.querySelector('strong').textContent = title
  btn.querySelector('small').textContent = size
  if (tag) {
    const badge = make('span')
    badge.className = 'badge'
    badge.textContent = tag
    btn.append(badge)
  }
  btn.onclick = () => {
    modal.querySelector('.shot').replaceWith(picture(p.data))
    get('#title').textContent = title
    get('#products').replaceChildren(productCard(p.data))
    modal.showModal()
    modal.scrollTop = 0
  }
  el.querySelector('b').textContent = formatPrice(price)
  if (old > price && price != null)
    el.querySelector('del').textContent = formatPrice(old)
  if (price != null) el.lastChild.append(step(p))
  return el
}
const grid = get('#grid')
let category = ''
function filter(animate = false) {
  const q = get('#query').value.trim().toLowerCase()
  const dir = +get('#sort').value
  const shown = [...items.values()].filter(
    (p) =>
      (!category || p.category === category) &&
      p.data[0].toLowerCase().includes(q),
  )
  if (dir)
    shown.sort(({ data: a }, { data: b }) =>
      a[2] == null ? 1 : b[2] == null ? -1 : dir * (a[2] - b[2]),
    )
  // Keep only the outgoing cards, never a queue of pending filter changes.
  grid.querySelector('.outgoing')?.remove()
  let outgoing
  if (
    animate &&
    grid.children.length &&
    !document.documentElement.classList.contains('keyboard')
  ) {
    outgoing = make('div')
    outgoing.className = 'outgoing'
    outgoing.inert = true
    outgoing.append(...grid.children)
  }
  grid.replaceChildren(...shown.map(card))
  if (!shown.length)
    grid.textContent = items.size
      ? 'Ничего не нашли. Измените запрос или категорию.'
      : 'Сейчас нет доступных товаров.'
  sync()
  if (outgoing) {
    grid.append(outgoing)
    const transitions = outgoing.getAnimations()
    Promise.allSettled(transitions.map((t) => t.finished)).then(() =>
      outgoing.remove(),
    )
  }
}
loadCatalog().then(({ categories, stale, local, date }) => {
  if (stale)
    get('#notice').textContent =
      'Таблица недоступна. Показываем ' +
      (local
        ? 'локальный каталог'
        : 'сохранённые цены от ' + new Date(date).toLocaleDateString('ru-RU')) +
      '. Уточните цены в магазине.'
  for (const [category, , products] of categories)
    for (const data of products) {
      const key = JSON.stringify([category, ...data.slice(0, 2)])
      items.set(key, { key, category, data })
    }
  for (const name of ['', ...categories.map((g) => g[0])]) {
    const btn = make('button')
    btn.textContent = name || 'Все товары'
    btn.ariaPressed = String(!name)
    btn.onclick = (event) => {
      const strip = btn.parentElement
      strip.scrollTo({
        left: btn.offsetLeft - (strip.clientWidth - btn.offsetWidth) / 2,
        behavior: event.detail ? 'auto' : 'instant',
      })
      if (category === name) return
      get('#chips [aria-pressed=true]').ariaPressed = 'false'
      btn.ariaPressed = 'true'
      category = name
      filter(event.detail > 0)
    }
    get('#chips').append(btn)
  }
  get('#query').oninput = () => filter()
  get('#sort').onchange = () => filter(true)
  try {
    for (const [key, count] of JSON.parse(
      localStorage.getItem('polus:bag') || '[]',
    )) {
      if (
        items.get(key)?.data[2] != null &&
        Number.isSafeInteger(count) &&
        count > 0
      )
        basket.set(key, count)
    }
  } catch {}
  renderBag()
  const promos = [...items.values()].filter((p) =>
    p.data[10]
      ?.toLowerCase()
      .split(/[,;] */)
      .includes('акция'),
  )
  if (promos.length) {
    const rail = get('#rail')
    get('#promo').hidden = false
    rail.append(...promos.map(card))
    const arrows = document.querySelectorAll(
      '#promo button[aria-label]:not(.step button)',
    )
    arrows.forEach(
      (btn, i) =>
        (btn.onclick = () =>
          rail.scrollBy({
            left: (i ? 1 : -1) * (rail.firstChild.offsetWidth + 16),
          })),
    )
    new ResizeObserver(() =>
      arrows.forEach(
        (btn) => (btn.hidden = rail.scrollWidth <= rail.clientWidth),
      ),
    ).observe(rail)
  }
  grid.ariaBusy = 'false'
  filter()
})
get('dialog button').onclick = get('dialog a').onclick = () => modal.close()
modal.onclick = (e) => {
  if (e.target === modal) modal.close()
}

function formatPrice(price) {
  if (price == null) return 'Цена уточняется'
  return (
    price.toLocaleString('ru-RU', {
      minimumFractionDigits: Number.isInteger(price) ? 0 : 2,
    }) + ' ₽'
  )
}

function productCard([name, size, price, ingredients, b, f, c, kcal]) {
  const section = document.createElement('section')
  section.className = 'product'
  function add(parent, tag, text) {
    const node = document.createElement(tag)
    node.textContent = text
    parent.append(node)
    return node
  }
  add(section, 'strong', size)
  add(section, 'b', formatPrice(price))
  if (ingredients) add(section, 'p', 'Состав: ' + ingredients + '.')
  if (kcal !== '') add(section, 'p', 'На 100 г · ' + kcal + ' ккал')
  if ([b, f, c].some((n) => n !== '')) {
    const dl = add(section, 'dl', '')
    for (const [label, n] of [
      ['Белки', b],
      ['Жиры', f],
      ['Углеводы', c],
    ]) {
      const group = add(dl, 'div', '')
      add(group, 'dt', label)
      add(group, 'dd', n === '' ? '—' : String(n).replace('.', ',') + ' г')
    }
  }
  return section
}

const common = '+73435215016'
let mapReady
function ensureMap() {
  if (!mapReady)
    mapReady = Promise.all(
      ['leaflet', 'cluster', 'tagil', 'streets', 'base'].map(
        (name) =>
          new Promise((resolve, reject) => {
            const script = make('script')
            script.async = false
            script.onload = resolve
            script.onerror = reject
            script.src = name + '.js'
            document.head.append(script)
          }),
      ),
    )
      .then(initMap)
      .catch(() => {
        mapReady = null
        get('#matches').textContent = 'Карта недоступна. Обновите страницу.'
      })
  return mapReady
}
const observer = new IntersectionObserver(
  (entries) => {
    if (entries.some((entry) => entry.isIntersecting)) {
      observer.disconnect()
      ensureMap()
    }
  },
  { rootMargin: '240px' },
)
observer.observe(get('#stores'))
get('#address').onfocus = ensureMap
function initMap() {
  const markers = L.markerClusterGroup({
    maxClusterRadius: 42,
    animate: false,
    showCoverageOnHover: false,
    iconCreateFunction: (group) =>
      L.divIcon({
        className: 'group-pin',
        html: String(group.getChildCount()),
        iconSize: [38, 38],
      }),
  }).addTo(map)
  const list = get('#list')

  function statusText(hours) {
    const match = hours.match(/(\d+):(\d+)–(\d+):(\d+)/)
    if (!match) return ''
    const [, h, m, end, min] = match.map(Number)
    const time = new Date(Date.now() + 5 * 3600000)
    const now = time.getUTCHours() * 60 + time.getUTCMinutes()
    const a = h * 60 + m,
      b = end * 60 + min
    return (a < b ? now >= a && now < b : now >= a || now < b)
      ? 'Открыто сейчас'
      : 'Закрыто'
  }
  setInterval(
    () =>
      document
        .querySelectorAll('[data-hours]')
        .forEach((el) => (el.textContent = statusText(el.dataset.hours))),
    30000,
  )
  function contact(s) {
    const phones = s.phones.length ? s.phones : [common]
    return (
      `<strong>${s.address}</strong><small data-hours="${s.hours}">${statusText(s.hours)}</small><span>${s.hours}</span>` +
      phones
        .map(
          (n) =>
            `<a href="tel:${n}">Позвонить ${n.replace(/^\+7(\d{3})(\d{3})(\d{2})(\d{2})$/, '+7 $1 $2-$3-$4')}${n === common ? ' (сеть)' : ''}</a>`,
        )
        .join('') +
      `<a href="https://yandex.ru/maps/?rtext=~${s.point.join(',')}" target="_blank" rel="noopener">Маршрут ↗</a>`
    )
  }
  function showStores() {
    const normalize = (s) =>
      s
        .toLowerCase()
        .replace(/ё/g, 'е')
        .replace(/[^а-яa-z0-9]/g, '')
    const query = normalize(get('#address').value)
    const matches = stores.filter((s) => normalize(s.address).includes(query))
    markers.clearLayers()
    list.replaceChildren()
    get('#matches').textContent = matches.length
      ? 'Магазинов на карте: ' + matches.length
      : 'Нет совпадений. Попробуйте другую улицу.'
    matches.forEach((s) => {
      const row = document.createElement('article')
      row.innerHTML = contact(s) + '<button>Показать на карте</button>'
      list.append(row)
      const marker = L.marker(s.point, {
        title: s.address,
        icon: L.divIcon({
          className: 'store-pin',
          html: '<svg aria-hidden="true"><use href="#pin"/></svg>',
          iconSize: [32, 38],
          iconAnchor: [16, 38],
          popupAnchor: [0, -36],
        }),
      })
        .addTo(markers)
        .bindPopup(contact(s), { maxWidth: 245, minWidth: 190 })
      marker.on('add', () =>
        marker.getElement().setAttribute('aria-label', s.address),
      )
      marker.on('popupopen', () => {
        list.querySelector('.selected')?.classList.remove('selected')
        row.classList.add('selected')
        list.scrollTop = row.offsetTop
      })
      marker.on('popupclose', () => row.classList.remove('selected'))
      row.onclick = (e) => {
        if (e.target.closest('a')) return
        map.setView(s.point, 16, { animate: false })
        marker.openPopup()
        get('#map').scrollIntoView({ block: 'nearest' })
      }
    })
    list.scrollTop = 0
    if (matches.length)
      map.fitBounds(
        matches.map((s) => s.point),
        { padding: [35, 48], maxZoom: 16, animate: false },
      )
  }
  get('#address').oninput = showStores
  new ResizeObserver(() => map.invalidateSize()).observe(get('#map'))
  showStores()

  return { showStores, list }
}
const n = stores.length
get('#count').textContent =
  n +
  ' магазин' +
  (n % 100 >= 11 && n % 100 <= 14
    ? 'ов'
    : n % 10 === 1
      ? ''
      : [2, 3, 4].includes(n % 10)
        ? 'а'
        : 'ов')
get('#nearest').onclick = () => {
  const fallback = () => get('#address').focus()
  if (!navigator.geolocation) return fallback()
  navigator.geolocation.getCurrentPosition(
    async ({ coords }) => {
      const ready = await ensureMap()
      if (!ready) return fallback()
      const { showStores, list } = ready
      const here = L.latLng(coords.latitude, coords.longitude)
      const closest = stores.reduce((a, b) =>
        here.distanceTo(a.point) < here.distanceTo(b.point) ? a : b,
      )
      get('#address').value = closest.address
      showStores()
      list.querySelector('button').click()
    },
    fallback,
    { timeout: 6500 },
  )
}
const cart = get('#cart'),
  order = get('#order'),
  fields = order.elements
for (const store of stores)
  fields.store.add(new Option(store.address, store.address))
get('#bag').onclick = get('#bar').onclick = () => {
  cart.showModal()
  cart.scrollTop = 0
}
get('#cart button').onclick = () => cart.close()
fields.method.onchange = () => {
  for (const field of [fields.store, fields.destination]) {
    field.parentElement.hidden = field.disabled = !field.disabled
  }
}
order.oninput = () => (get('#draft').hidden = true)
function renderBag() {
  const lines = get('#lines')
  const active = document.activeElement
  const ref = active.closest('.step')?.item
  const sign = ref ? active.textContent : ''
  lines.replaceChildren()
  let sum = 0
  for (const [key, count] of basket) {
    const p = items.get(key),
      [name, size, price] = p.data
    const row = make('div'),
      label = make('span')
    row.className = 'line'
    sum += Math.round(price * 100) * count
    label.textContent =
      [name, size].filter(Boolean).join(', ') +
      ' · ' +
      formatPrice(price * count)
    row.append(label, step(p))
    lines.append(row)
  }
  sync()
  if (ref && cart.open)
    (
      [...lines.querySelectorAll('button')].find(
        (btn) =>
          btn.parentElement.item === ref &&
          btn.textContent === sign &&
          !btn.hidden,
      ) || get('#cart button')
    ).focus()
  get('#draft').hidden = true
  const empty = !basket.size
  get('#bar').hidden = order.hidden = empty
  const total = formatPrice(sum / 100)
  get('#bag span').textContent = empty ? 'Корзина' : total
  get('#bar').textContent = 'Корзина · ' + total
  get('#total').textContent = empty
    ? 'Добавьте товары из каталога'
    : 'Итого ' + total
}
order.onsubmit = (e) => {
  e.preventDefault()
  const f = Object.fromEntries(new FormData(order))
  const text = [
    'Заказ в Полюс-Торг',
    ...Array.from(basket, ([key, count]) => {
      const [name, size, price] = items.get(key).data
      return (
        [name, size].filter(Boolean).join(', ') +
        ' × ' +
        count +
        ' = ' +
        formatPrice(price * count)
      )
    }),
    get('#total').textContent,
    f.customer + ' · ' + f.phone,
    f.method + ' — ' + (f.store || f.destination),
    f.when,
    f.comment,
  ]
    .filter(Boolean)
    .join('\n')
  get('#draft').hidden = false
  get('#draft textarea').value = text
  get('#draft p').textContent = 'Скопируйте текст или позвоните в магазин.'
  const number =
    ORDER_PHONE ||
    stores.find((s) => s.address === f.store)?.phones[0] ||
    common
  get('#call').href = 'tel:' + number
  get('#draft').scrollIntoView({ block: 'nearest' })
  const url = ORDER_TELEGRAM
    ? 'https://t.me/' + ORDER_TELEGRAM
    : ORDER_WHATSAPP
      ? 'https://wa.me/' + ORDER_WHATSAPP
      : ''
  if (url)
    window.open(
      url + '?text=' + encodeURIComponent(text),
      '_blank',
      'noopener,noreferrer',
    )
}
get('#copy').onclick = async () => {
  const area = get('#draft textarea')
  try {
    await navigator.clipboard.writeText(area.value)
    get('#draft p').textContent = 'Текст скопирован'
  } catch {
    area.focus()
    area.select()
    get('#draft p').textContent = 'Скопируйте выделенный текст вручную'
  }
}

async function reviews() {
  if (
    ![REVIEWS_CSV_URL, REVIEW_FORM_URL].every((url) =>
      url.startsWith('https://'),
    )
  )
    return
  const section = get('#reviews')
  section.hidden = false
  get('#reviews a').href = REVIEW_FORM_URL
  const container = get('#reviews div')
  try {
    const [header, ...rows] = parseCSV(await fetchCatalog(REVIEWS_CSV_URL))
    const columns = header.map((s) => s.toLowerCase())
    for (const row of rows) {
      const read = (name) => row[columns.indexOf(name)] || ''
      const text = read('отзыв') || read('текст')
      if (read('опубликовать').toLowerCase() !== 'да' || !text) continue
      const block = make('blockquote'),
        author = make('strong')
      block.textContent = text
      author.textContent = read('имя')
      block.append(author)
      container.append(block)
    }
  } catch {
    container.textContent = 'Не удалось загрузить отзывы.'
  }
}
reviews()
