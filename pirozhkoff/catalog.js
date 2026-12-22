function parseCSV(text){
  text=text.replace(/^\uFEFF/,'').trim()
  const header=text.split(/[\r\n]/,1)[0]
  const delimiter=[',',';','\t'].sort((a,b)=>header.split(b).length-header.split(a).length)[0]
  const rows=[]
  let row=[], field='', quoted=false
  for(let i=0;i<text.length;i++){
    const ch=text[i]
    if(ch==='"'){
      if(quoted && text[i+1]==='"'){ field+='"'; i++ }
      else quoted=!quoted
    }else if(!quoted && (ch===delimiter || ch==='\n' || ch==='\r')){
      row.push(field.trim())
      field=''
      if(ch!==delimiter){
        rows.push(row)
        row=[]
        if(ch==='\r' && text[i+1]==='\n')i++
      }
    }else field+=ch
  }
  if(quoted)throw Error('Незакрытые кавычки')
  rows.push([...row,field.trim()])
  return rows
}

function priceNumber(value){
  const number=value.replace(/\s/g,'').replace(/₽$/,'').replace(',','.')
  return /^\d+(\.\d{1,2})?$/.test(number) && Number.isFinite(+number)?+number:null
}
const $=id=>document.getElementById(id)
function clock(){
 const d=new Date(Date.now()+5*3600000), h=d.getUTCHours(), end=d.getUTCDay()?21:19
 const open=h>=7&&h<end
 $('hours').className=open?'open':''
 $('hours').textContent=open?'● Сейчас открыто до '+end+':00':'Сейчас закрыто · Откроемся '+(h<7?'сегодня':'завтра')+' в 7:00'
}
clock()
setInterval(clock,30000)
function add(parent,tag,text,cls=''){
 const e=document.createElement(tag)
 e.textContent=text
 e.className=cls
 parent.append(e)
 return e
}
let products=[],filter='Все'
function read(text){
 const [head,...rows]=parseCSV(text)
 const data=rows.map(row=>{
  const get=k=>row[head.indexOf(k)]||''
  return {details:['Состав','Белки','Жиры','Углеводы','ккал'].map(k=>[k,get(k)]).filter(pair=>pair[1]),name:get('Название'),group:get('Категория'),size:get('Вес/объём'),price:priceNumber(get('Цена')),stock:get('В наличии').toLowerCase(),fresh:get('Сегодня из печи').toLowerCase()==='да',order:+get('Порядок')||Infinity,q:0}
 }).filter(p=>p.name&&p.price!==null&&p.group)
 if(!data.length)throw Error()
 products=data.sort((a,b)=>a.order-b.order)
}

const money=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:2})+' ₽'
const available=p=>['да','под заказ'].includes(p.stock)
const state=p=>p.stock==='да'?'В наличии':p.stock==='под заказ'?'Под заказ':p.stock==='нет'?'Нет в наличии':'Уточните наличие'
const key=p=>JSON.stringify([p.group,p.name,p.size])
const storageKey='pirozhkoff:cart:1'
let example=false
function restore(){
 try{
  const saved=JSON.parse(localStorage.getItem(storageKey))
  if(!saved)return
  $('note').value=saved.note||''
  for(const p of products){
   const q=saved.items[key(p)]
   if(available(p)&&Number.isSafeInteger(q)&&q>0)p.q=q
  }
 }catch{}
}
function save(){
 try{
  const items=Object.fromEntries(products.filter(p=>p.q).map(p=>[key(p),p.q]))
  localStorage.setItem(storageKey,JSON.stringify({items,note:$('note').value}))
 }catch{}
}
$('note').oninput=save
function change(p,d){
 p.q=Math.max(0,p.q+d)
 save()
 basket()
 for(const id of ['count','amount']){
  const n=$(id)
  n.classList.remove('pop')
  void n.offsetWidth
  n.classList.add('pop')
 }
}
function basket(){
 let sum=0,count=0,lines=[]
 $('items').replaceChildren()
 for(const p of products.filter(p=>p.q)){
  const line=p.name+' ('+(p.size||'вес уточнить')+') × '+p.q+' — '+money(p.price*p.q)
  lines.push(line)
  sum+=p.q*p.price
  count+=p.q
  const row=add($('items'),'div','','row')
  add(row,'div',line,'title')
  const box=add(row,'div','','qty')
  for(const d of [-1,1]){
   const btn=add(box,'button',d===1?'+':'−')
   btn.ariaLabel=(d===1?'Добавить ':'Убрать ')+p.name
   btn.onclick=()=>{
    change(p,d)
    const next=[...$('items').querySelectorAll('button')].find(el=>el.ariaLabel===btn.ariaLabel)
    ;(next||$('cart').querySelector('button')).focus({preventScroll:true})
   }
   if(d<0)add(box,'span',p.q)
  }
 }
 $('count').textContent=$('amount').textContent=count
 $('cost').textContent=money(sum)
 $('checkout').hidden=!count
 if(!count)$('items').textContent='Пока пусто. Выберите что-нибудь из меню.'
 $('total').textContent='Итого примерно '+money(sum)
 $('send').onclick=()=>openMax(['Здравствуйте! Хочу сделать предзаказ на самовывоз с пр. Вагоностроителей, 2А.',...lines,$('total').textContent,$('note').value,'Подтвердите, пожалуйста, наличие, вес, стоимость и время готовности.'].join('\n'))
}
function card(root,p){
 const el=add(root,'div','','product')
 const btn=add(el,'button','','view')
 btn.setAttribute('aria-haspopup','dialog')
 add(btn,'span',state(p),'status '+(p.stock==='да'?'yes':''))
 if(p.fresh&&root===$('list'))add(btn,'span','Из печи','fresh')
 add(btn,'span',p.name,'name')
 add(btn,'span',p.size||'Вес уточняется','size')
 add(btn,'span',money(p.price),'price')
 btn.onclick=()=>details(p)
 if(available(p)){
  const plus=add(el,'button','+','plus')
  plus.ariaLabel='Добавить в корзину — '+p.name
  plus.onclick=()=>change(p,1)
 }
}
function details(p){
 $('productName').textContent=p.name
 const box=$('info')
 box.replaceChildren()
 add(box,'p',[p.size,money(p.price),state(p)].filter(Boolean).join(' · '))
 if(p.details.length){
  const dl=add(box,'dl','')
  for(const [name,value] of p.details){
   add(dl,'dt',name)
   add(dl,'dd',value)
  }
 }
 if(example)add(box,'small','Пример меню. Уточните цену, вес и наличие в MAX.')
 $('buy').disabled=!available(p)
 $('buy').textContent=available(p)?'В корзину · '+money(p.price):state(p)
 $('buy').onclick=()=>{change(p,1);$('sheet').close()}
 $('sheet').showModal()
 $('sheet').scrollTop=0
}
let start=null
$('sheet').addEventListener('touchstart',e=>{
 start=e.touches.length===1&&$('sheet').scrollTop<=0?e.touches[0]:null
},{passive:true})
$('sheet').addEventListener('touchend',e=>{
 const end=e.changedTouches[0]
 if(start&&end.clientY-start.clientY>65+Math.abs(end.clientX-start.clientX))$('sheet').close()
 start=null
},{passive:true})
function chooseGroup(group){
 filter=products.some(p=>p.group===group)?group:'Все'
 for(const btn of $('filters').children){
  btn.classList.toggle('active',btn.textContent===filter)
  btn.setAttribute('aria-pressed',btn.textContent===filter)
 }
 $('list').replaceChildren()
 for(const p of products)if(filter==='Все'||filter===p.group)card($('list'),p)
}
async function csv(url){
 const r=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(10000)})
 if(!r.ok)throw Error()
 return r.text()
}
async function reviews(){
 if(!REVIEWS_CSV_URL)return
 try{
  const [head,...rows]=parseCSV(await csv(REVIEWS_CSV_URL))
  for(const row of rows){
   const [name,text,stars,source]=['Имя','Текст','Оценка','Источник'].map(k=>row[head.indexOf(k)])
   if(!name||!text||!source||!stars||!(+stars.replace(',','.')>0&&+stars.replace(',','.')<=5))continue
   const item=add($('quotes'),'figure','')
   add(item,'b',stars+' ★')
   add(item,'blockquote',text)
   add(item,'figcaption',name+' · '+source)
   if($('quotes').childElementCount===3)break
  }
  $('reviews').hidden=!$('quotes').childElementCount
 }catch{}
}
async function init(){
 basket()
 if(CATALOG_CSV_URL){
  $('notice').textContent='Загружаем меню…'
  for(let i=0;i<6;i++)add($('list'),'div','','skeleton')
  try{
   read(await csv(CATALOG_CSV_URL))
   $('notice').textContent=''
  }catch{example=true}
 }else example=true
 if(example){
  read(demo)
  $('notice').textContent=(CATALOG_CSV_URL?'Не удалось обновить меню. ':'')+'Пример меню. Цены, вес и наличие уточняйте в MAX.'
  $('sample').textContent=$('notice').textContent
 }
 restore()
 basket()
 for(const group of new Set(['Все',...products.map(p=>p.group)])){
  add($('filters'),'button',group).onclick=()=>chooseGroup(group)
 }
 chooseGroup(filter)
 for(const p of products.filter(p=>p.fresh))card($('rail'),p)
 $('oven').hidden=!$('rail').childElementCount
}
init()
reviews()
if('IntersectionObserver' in window){
 const observer=new IntersectionObserver(entries=>{
  for(const e of entries)if(e.isIntersecting){
   e.target.classList.add('appear')
   observer.unobserve(e.target)
  }
 })
 document.querySelectorAll('.wrap,article,aside,footer').forEach(el=>observer.observe(el))
}
function openMax(order=''){
 if(!order && MAX_PROFILE_URL){window.open(MAX_PROFILE_URL,'_blank','noopener');return}
 $('copyStatus').textContent=''
 $('launch').href=MAX_PROFILE_URL||'https://web.max.ru/'
 $('hint').textContent=(MAX_PROFILE_URL?'Откройте чат пекарни.':'В MAX найдите пекарню по номеру 89826976030.')+(order?' Вставьте заказ в чат и отправьте его.':'')
 $('draft').value=order||'89826976030'
 $('contact').showModal()
 copyDraft()
}
async function copyDraft(){
 const el=$('draft')
 let ok=false
 try{await navigator.clipboard.writeText(el.value);ok=true}
 catch{el.select();try{ok=document.execCommand('copy')}catch{}}
 $('copyStatus').textContent=ok?(el.value==='89826976030'?'Номер скопирован':'Заказ скопирован'):'Скопируйте текст вручную'
}


if('IntersectionObserver' in window){
 const loader=new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting){
   entry.target.classList.add('ready')
   loader.unobserve(entry.target)
  }
 },{rootMargin:'650px'})
 document.querySelectorAll('aside,footer').forEach(el=>loader.observe(el))
}else document.querySelectorAll('aside,footer').forEach(el=>el.classList.add('ready'))
