document.addEventListener('keydown',()=>document.documentElement.classList.add('keyboard'),true)
document.addEventListener('pointerdown',()=>document.documentElement.classList.remove('keyboard'),true)
const get = selector => document.querySelector(selector)
const modal = get('dialog')
loadCatalog().then(({categories,date,local})=>{
  const original=JSON.parse(get('#offline-catalog').textContent).categories
  get('dialog .demo').hidden=!local
  categories.forEach(([name,,products],index)=>{
    const row=original.findIndex(group=>group[0]===name)
    const i=original[row]?.[1] ?? 2
    const id = ['bakery','meals','dairy'][row] || 'category-'+index
    const link = document.createElement('a')
    link.href = '#'+id
    link.style.setProperty('--pos',i*100/3+'%')
    link.innerHTML = '<div class="photo"></div><span></span><svg><use href="#arrow"/></svg>'
    link.querySelector('span').textContent=name
    get('.grid').append(link)
    const shelf = document.createElement('section')
    shelf.id=id
    shelf.className='shelf'
    shelf.innerHTML=`<div class="shelf-head">
      <h2></h2>
      <p class="demo">Пример каталога · цены условные</p>
    </div><div class="track">
      <div class="controls">
        <button aria-controls="${id}-rail" aria-label="Предыдущий товар"><svg aria-hidden="true"><use href="#arrow"/></svg></button>
        <button aria-controls="${id}-rail" aria-label="Следующий товар"><svg aria-hidden="true"><use href="#arrow"/></svg></button>
      </div>
      <div class="rail" id="${id}-rail"></div></div>`
    shelf.querySelector('h2').textContent=name
    shelf.querySelector('.demo').hidden=!local
    for(const button of shelf.querySelectorAll('.controls button'))button.ariaLabel+=' — '+name
    get('#shelves').append(shelf)
    products.forEach(product=>{
      const [title,size,price,,,,,,photo]=product
      const col=original[row]?.[2].findIndex(item=>item[0]===title) ?? -1
      const sheet=col<0?'none':col<3?'url(products.webp)':'url(more.webp)'
      const position=(col%3)*50+'% '+row*50+'%'
      function picture(element){
        element.style.setProperty('--sheet',sheet)
        element.style.setProperty('--shot',position)
        const shot=element.querySelector('.shot')
        shot.replaceChildren()
        if(photo){
          const img=document.createElement('img')
          img.alt=''
          img.referrerPolicy='no-referrer'
          img.src=photo
          shot.append(img)
        }
      }
      const card=document.createElement('button')
      card.setAttribute('aria-haspopup','dialog')
      card.innerHTML='<span class="shot"></span><strong></strong><small></small><b></b><svg><use href="#arrow"/></svg>'
      card.querySelector('strong').textContent=title
      card.querySelector('small').textContent=size
      card.querySelector('b').textContent=formatPrice(price)
      picture(card)
      card.onclick=()=>{
        picture(modal)
        get('#title').textContent=title
        get('#products').replaceChildren(productCard(product))
        modal.showModal()
        modal.scrollTop=0
      }
      shelf.querySelector('.rail').append(card)
    })
    const rail=shelf.querySelector('.rail')
    const [prev,next]=shelf.querySelectorAll('.controls button')
    // Keep the original set in the middle so native swipes can cross either seam.
    const cards=Array.from(rail.children)
    if(cards.length===1){
      shelf.querySelector('.controls').remove()
      return
    }
    function copySet(){
      return cards.map(card=>{
        const copy=card.cloneNode(true)
        copy.tabIndex=-1
        copy.setAttribute('aria-hidden','true')
        copy.onclick=card.onclick
        return copy
      })
    }
    rail.prepend(...copySet(),...copySet())
    rail.append(...copySet(),...copySet())
    let stride=0, target=null, timer
    const count=cards.length
    const wrap=i=>((i%count)+count)%count
    function jump(index){
      rail.scrollTo({left:stride*(2*count+wrap(index)),behavior:'instant'})
    }
    function resize(){
      const a=cards[0].getBoundingClientRect()
      const width=(cards[1].getBoundingClientRect().left-a.left)/(rail.currentCSSZoom || parseFloat(getComputedStyle(document.body).zoom) || 1)
      if(!width||width===stride)return
      const index=stride?Math.round(rail.scrollLeft/stride):0
      stride=width
      target=null
      jump(index)
    }
    function settle(){
      const index=Math.round(rail.scrollLeft/stride)
      if(Math.abs(index*stride-rail.scrollLeft)>1)return
      if(target!==null&&index!==target)return
      target=null
      if(index<2*count||index>=3*count)jump(index)
    }
    function step(direction,event){
      const current=Math.round(rail.scrollLeft/stride)
      target=(target??current)+direction
      if(target<count||target>=4*count){
        const offset=target<count?count:-count
        rail.scrollBy({left:offset*stride,behavior:'instant'})
        target+=offset
      }
      const smooth=event.detail!==0&&!matchMedia('(prefers-reduced-motion: reduce)').matches
      rail.scrollTo({left:target*stride,behavior:smooth?'smooth':'instant'})
      if(!smooth)settle()
    }
    prev.onclick=e=>step(-1,e)
    next.onclick=e=>step(1,e)
    for(const type of ['pointerdown','wheel','keydown']){
      rail.addEventListener(type,()=>{target=null},{passive:true})
    }
    rail.addEventListener('scrollend',settle)
    rail.addEventListener('scroll',()=>{
      clearTimeout(timer)
      timer=setTimeout(settle,160)
    },{passive:true})
    resize()
    new ResizeObserver(resize).observe(rail)
  })
  const stamp=document.createElement('small')
  stamp.className='demo'
  stamp.textContent='Цены обновлены: '+new Date(date.length===10?date+'T00:00:00':date).toLocaleDateString('ru-RU')
  get('#shelves').append(stamp)
  if(location.hash) get('#shelves').querySelectorAll('section').forEach(section=>{
    if('#'+section.id===location.hash)section.scrollIntoView()
  })
})
get('dialog button').onclick = get('dialog a').onclick = ()=>modal.close()
modal.onclick = e=>{if(e.target===modal) modal.close()}

function formatPrice(price){
  if(price==null)return 'Цена уточняется'
  return price.toLocaleString('ru-RU',{minimumFractionDigits:Number.isInteger(price)?0:2})+' ₽'
}

function productCard([name,size,price,ingredients,b,f,c,kcal]){
  const section=document.createElement('section')
  section.className='product'
  function add(parent,tag,text){
    const node=document.createElement(tag)
    node.textContent=text
    parent.append(node)
    return node
  }
  add(section,'strong',size)
  add(section,'b',formatPrice(price))
  if(ingredients)add(section,'p','Состав: '+ingredients+'.')
  if(kcal!=='')add(section,'p','На 100 г · '+kcal+' ккал')
  if([b,f,c].some(n=>n!=='')){
    const dl=add(section,'dl','')
    for(const [label,n] of [['Белки',b],['Жиры',f],['Углеводы',c]]){
      const group=add(dl,'div','')
      add(group,'dt',label)
      add(group,'dd',n===''?'—':String(n).replace('.',',')+' г')
    }
  }
  return section
}

const markers = L.markerClusterGroup({maxClusterRadius:42,animate:false,showCoverageOnHover:false,iconCreateFunction:group=>L.divIcon({className:'group-pin',html:String(group.getChildCount()),iconSize:[38,38]})}).addTo(map)
const list = get('#list')
const common = '+73435215016'
function contact(s){
  const phones = s.phones.length ? s.phones : [common]
  return `<strong>${s.address}</strong><span>${s.hours}</span>`+
    phones.map(n=>`<a href="tel:${n}">${n.replace(/^\+7(\d{3})(\d{3})(\d{2})(\d{2})$/, '+7 $1 $2-$3-$4')}${n===common?' (сеть)':''}</a>`).join('')+
    `<a href="https://yandex.ru/maps/org/${s.id}/" target="_blank" rel="noopener">Яндекс Карты ↗</a>`
}
function showStores(){
  const normalize = s=>s.toLowerCase().replace(/ё/g,'е').replace(/[^а-яa-z0-9]/g,'')
  const query = normalize(get('input').value)
  const matches = stores.filter(s=>normalize(s.address).includes(query))
  markers.clearLayers()
  list.replaceChildren()
  get('[role=status]').textContent = matches.length ? 'Магазинов на карте: '+matches.length : 'Нет совпадений. Попробуйте другую улицу.'
  matches.forEach(s=>{
    const row=document.createElement('article')
    row.innerHTML=contact(s)+'<button>Показать на карте</button>'
    list.append(row)
    const marker=L.marker(s.point,{title:s.address,icon:L.divIcon({
      className:'store-pin',html:'<svg aria-hidden="true"><use href="#pin"/></svg>',iconSize:[32,38],iconAnchor:[16,38],popupAnchor:[0,-36]
    })}).addTo(markers).bindPopup(contact(s),{maxWidth:245,minWidth:190})
    marker.on('add',()=>marker.getElement().setAttribute('aria-label',s.address))
    marker.on('popupopen',()=>{
      list.querySelector('.selected')?.classList.remove('selected')
      row.classList.add('selected')
      list.scrollTop=row.offsetTop
    })
    marker.on('popupclose',()=>row.classList.remove('selected'))
    row.querySelector('button').onclick=()=>{
      map.setView(s.point,16,{animate:false})
      marker.openPopup()
      get('#map').scrollIntoView({block:'nearest'})
    }
  })
  list.scrollTop=0
  if(matches.length)map.fitBounds(matches.map(s=>s.point),{padding:[35,48],maxZoom:16,animate:false})
}
get('input').oninput=showStores
new ResizeObserver(()=>map.invalidateSize()).observe(get('#map'))
showStores()





