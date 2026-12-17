const map=L.map('map',{scrollWheelZoom:false,preferCanvas:true,minZoom:10,maxZoom:17,maxBounds:[[57.78,59.76],[58.05,60.3]]}).setView([57.91,60],11)
map.attributionControl.addAttribution('<a href="https://openfreemap.org/">OpenFreeMap</a> · <a href="https://openmaptiles.org/">OpenMapTiles</a> · © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>')
const labels=[]
const roads=L.layerGroup()
const overview=L.layerGroup()
function drawFeatures(features,layer){
  for(const [kind,points,label] of features){
    if(label){labels.push([kind,points,label]);continue}
    const base={interactive:false,smoothFactor:1.3}
    if(kind==='water'||kind==='landcover'){
      L.polygon(points,{...base,stroke:false,fillOpacity:1,fillColor:kind==='water'?'#9bcee2':'#c3dbb6'}).addTo(map)
    }else{
      const main=['trunk','primary','secondary'].includes(kind)
      L.polyline(points,{...base,color:main?'#f3c578':kind==='rail'?'#c5bfba':'white',weight:main?3:2}).addTo(layer)
    }
  }
}
drawFeatures(geography,overview)
drawFeatures(streets,roads)
const names=L.layerGroup().addTo(map)
function renderNames(){
  const z=map.getZoom()
  const detailed=z>=14
  map.removeLayer(detailed?overview:roads)
  ;(detailed?roads:overview).addTo(map)
  names.clearLayers()
  const occupied=[]
  const seen=new Set()
  for(const [kind,coords,label] of labels){
    const street=kind==='transportation_name'
    if(street!==detailed||seen.has(label)||!map.getBounds().contains(coords))continue
    const p=map.latLngToContainerPoint(coords)
    if(occupied.some(q=>Math.abs(p.x-q.x)<145&&Math.abs(p.y-q.y)<40))continue
    occupied.push(p)
    seen.add(label)
    const span=document.createElement('span')
    span.textContent=label
    L.marker(coords,{interactive:false,keyboard:false,pane:'overlayPane',icon:L.divIcon({className:'map-label',html:span,iconSize:[160,20]})}).addTo(names)
  }
}
map.on('moveend',renderNames)
renderNames()
