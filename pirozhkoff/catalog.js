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
  return {name:get('Название'),group:get('Категория'),size:get('Вес/объём'),price:priceNumber(get('Цена')),stock:get('В наличии').toLowerCase(),fresh:get('Сегодня из печи').toLowerCase()==='да',order:+get('Порядок')||Infinity,q:0}
 }).filter(p=>p.name&&p.price!==null&&p.group)
 if(!data.length)throw Error()
 products=data.sort((a,b)=>a.order-b.order)
}
function render(){
 for(const id of ['filters','list','items'])$(id).replaceChildren()
 for(const group of new Set(['Все',...products.map(p=>p.group)])){
  const tab=add($('filters'),'button',group,group===filter?'active':'')
  tab.setAttribute('aria-pressed',group===filter)
  tab.onclick=()=>chooseGroup(group)
 }
 let sum=0,count=0,lines=[]
 for(const p of products){
  const yes=p.stock==='да',pre=p.stock==='под заказ'
  function quantity(row){
   const box=add(row,'div','','qty')
   function change(delta){
    const button=add(box,'button',delta<0?'−':p.q?'+':pre?'Предзаказ +':'В корзину +')
    button.setAttribute('aria-label',(delta<0?'Убрать ':'Добавить ')+p.name)
    button.onclick=()=>{
     const inCart=$('cart').open
     p.q+=delta
     render()
     const root=inCart?$('items'):$('list')
     const next=[...root.querySelectorAll('button')].find(el=>el.ariaLabel===button.ariaLabel)
     ;(next||$('cart').querySelector('button')).focus({preventScroll:true})
    }
   }
   if(p.q){change(-1);add(box,'span',p.q)}
   if(yes||pre)change(1)
  }
  if(filter==='Все'||filter===p.group){
   const row=add($('list'),'div','','row'),title=add(row,'div','','title')
   add(title,'h3',p.name)
   add(title,'span',(p.size||'Вес уточняется')+(yes&&p.fresh?' · Сегодня из печи':''),'tag')
   add(row,'span',yes?'В наличии':pre?'Под заказ':p.stock==='нет'?'Нет в наличии':'Уточните наличие',yes?'stock open':'stock')
   add(row,'strong',p.price+' ₽')
   quantity(row)
  }
  if(p.q){
   const line=p.name+' ('+(p.size||'вес уточнить')+') × '+p.q+' — '+(p.price*p.q).toFixed(2)+' ₽'
   lines.push(line)
   sum+=p.q*p.price
   count+=p.q
   const row=add($('items'),'div','','row')
   add(row,'div',line,'title')
   quantity(row)
  }
 }
 $('count').textContent=count
 $('checkout').hidden=!count
 if(!count)$('items').textContent='Пока пусто. Выберите что-нибудь из меню.'
 $('total').textContent='Итого примерно '+sum.toLocaleString('ru-RU')+' ₽'
 function message(){
  $('send').onclick=()=>openMax(['Здравствуйте! Хочу сделать предзаказ на самовывоз с пр. Вагоностроителей, 2А.',...lines,$('total').textContent,$('note').value,'Подтвердите, пожалуйста, наличие, вес, стоимость и время готовности.'].join('\n'))
 }
 $('note').oninput=message
 message()
}
async function init(){
 if(CATALOG_CSV_URL){
  $('notice').textContent='Загружаем меню…'
  try{
   const response=await fetch(CATALOG_CSV_URL,{cache:'no-store',signal:AbortSignal.timeout(10000)})
   if(!response.ok)throw Error()
   read(await response.text())
   $('notice').textContent=''
  }catch{
   read(demo)
   $('notice').textContent='Не удалось обновить меню. Показываем пример из локального каталога. Уточните цены, вес и наличие в MAX.'
  }
 }else{
  read(demo)
  $('notice').textContent='Пример меню. Цены, вес и наличие уточняйте в MAX.'
 }
 render()
}
init()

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

function chooseGroup(group){
 filter=products.some(p=>p.group===group)?group:'Все'
 render()
 $('filters').querySelector('.active').focus({preventScroll:true})
}
