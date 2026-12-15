import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { config } from '../app/config.js?v=20261215-5';
// Application-flow tests with test doubles. These do NOT verify ArcGIS rendering,
// CDN behavior, live service permissions or browser accessibility.
test('OAuth popup forwards the response to the dashboard or reports a missing opener', () => {
  const html=fs.readFileSync(new URL('../app/oauth-callback.html',import.meta.url),'utf8');
  const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const events=[];
  let closed=false;
  const status={textContent:''};
  const window={location:{search:'?code=example&state=example'},opener:{dispatchEvent:event=>events.push(event)},close:()=>{closed=true;}};
  class CustomEvent{constructor(type,options){this.type=type;this.detail=options.detail;}}
  vm.runInNewContext(script,{window,CustomEvent,document:{getElementById:()=>status}});
  assert.equal(events[0].type,'arcgis:auth:location:search');
  assert.equal(events[0].detail,window.location.search);
  assert.equal(closed,true);
  window.opener=null;closed=false;
  vm.runInNewContext(script,{window,CustomEvent,document:{getElementById:()=>status}});
  assert.match(status.textContent,/Unable to complete sign-in/);
  assert.equal(closed,false);
});

for (const scenario of ['portal', 'portal-overlay-failure']) {
test(scenario + ' startup, overlays, linked results, filters, persistence and query failure', async () => {
  // The mock DOM and ArcGIS objects exercise the app without network requests.
  class Element {
    constructor(){this.children=[];this.textContent='';this.value='';this.checked=false;this.hidden=false;this.dataset={};this.style={};this.attrs={};this.listeners={};this.classes=new Set();this.classList={toggle:(name,on)=>on?this.classes.add(name):this.classes.delete(name)};}
    focus(){}
    addEventListener(name,handler){this.listeners[name]=handler;}
    append(...nodes){this.children.push(...nodes);}
    replaceChildren(...nodes){this.children=nodes;}
    setAttribute(name,value){this.attrs[name]=value;}
    showModal(){this.open=true;}
    close(){this.open=false;this.listeners.close?.();}
  }
  const ids=['status','retry','overlay-warnings','basemap-select','welcome-dialog','welcome-continue','welcome-dismiss','welcome-error','status-filter','search','extent-only','refresh','save','reset','map','mode','source','total','active','chart','results','list-note'];
  ids.push('scene-basemap-select','toggle-3d','scene','map-tag','project-panel','project-front','project-back','project-flipper','project-open','project-close','project-back-button','tab-overview','tab-schedule','pane-overview','pane-schedule','project-name','dashboard-name','project-id','project-badge','project-summary','detail-fields','schedule-rows');
  const elements=Object.fromEntries(ids.map(id=>[id,new Element()]));
  elements['overlay-warnings'].hidden=true;
  const store=new Map();
  globalThis.localStorage={getItem:key=>store.get(key)||null,setItem:(key,value)=>store.set(key,value),removeItem:key=>store.delete(key)};
  globalThis.document={getElementById:id=>elements[id],createElement:()=>new Element()};
  globalThis.customElements={whenDefined:async()=>{}};
  globalThis.matchMedia=()=>({matches:true});
  globalThis.location={reload:()=>{}};
  let failQuery=false, removed=0, clicked, hitOptions;
  const mockLayerView={highlight:()=>({remove:()=>{removed++;}})};
  const view={center:{longitude:-105.45,latitude:39.75},zoom:8,extent:{clone(){return this;}},goTo:async(target)=>{view.target=target;},whenLayerView:async()=>mockLayerView,on:(name,handler)=>{if(name==='click')clicked=handler;},hitTest:async(event,options)=>{hitOptions=options;return {results:[{graphic:theLayer.source[0]}]};}};
  elements.scene.view={...view,center:{longitude:-105.2,latitude:39.7},scale:45000};elements.scene.viewOnReady=async()=>{};
  elements.map.view=view;elements.map.viewOnReady=async()=>{};
  const originalCardFields=config.cardFields, originalScheduleFields=config.scheduleFields, originalFields=config.fields;
  config.fields={name:'name',status:'status'};
  config.cardFields=[{field:'status',label:'Status'}];
  config.scheduleFields=[{field:'status',label:'Parent milestone'},{field:'name',label:'Child checkpoint',nested:true}];
  let theLayer;
  const registrations=[];
  const createdLayers=[];
  class FeatureLayer {
    constructor(options){
      Object.assign(this,options);createdLayers.push(this);
      if(options.portalItem?.id===config.hostedFeatureLayerItemId){
        this.objectIdField='OBJECTID';this.fields=[{name:'name',type:'string'},{name:'status',type:'string'}];
        this.source=Array.from({length:18},(_,index)=>({
          attributes:{OBJECTID:index+1,name:index===0?'Golden project':'Project '+(index+1),status:['Active','Planned','Complete'][index%3]},
          geometry:{type:'point',longitude:-105,latitude:40},
        }));
      }
      if(this.source){theLayer=this;for(const feature of this.source)feature.layer=this;}
    }
    async load(){
      assert.equal(elements['welcome-dialog'].open,false,'Layer requests must wait until the welcome dialog closes');
      assert.equal(registrations.length,1,'OAuth must be registered before loading hosted layers');
      if(scenario==='portal-overlay-failure'&&this.title==='MHFD Boundary')throw new Error('Simulated overlay load failure');
    }
    createQuery(){return {where:this.definitionExpression||'1=1'};}
    // Evaluate only the query patterns used by these scenarios, not arbitrary ArcGIS SQL.
    filtered(q){
      if(failQuery) throw Error('Simulated feature query failure');
      assert.equal(this,theLayer,'Only the basin layer should be queried');
      let rows=this.source;
      const statuses=[...q.where.matchAll(/status = '([^']+)'/g)].map(m=>m[1]);
      for(const status of statuses) rows=rows.filter(f=>f.attributes.status===status);
      const search=q.where.match(/LIKE '%([^%]+)%'/);
      if(search) rows=rows.filter(f=>f.attributes.name.toUpperCase().includes(search[1]));
      if(q.objectIds)rows=rows.filter(f=>q.objectIds.includes(f.attributes.OBJECTID));
      return rows;
    }
    async queryFeatureCount(q){return this.filtered(q).length;}
    async queryObjectIds(q){return this.filtered(q).map(f=>f.attributes.OBJECTID);}
    async queryFeatures(q){return {features:this.filtered(q)};}
    refresh(){}
  }
  class MapMock{constructor(options){Object.assign(this,options);this.layers.addMany=(layers,index)=>this.layers.splice(index,0,...layers);}}
  let failBasemap=false;
  class TileLayer{constructor(options){Object.assign(this,options);}}
  class Basemap{constructor(options){Object.assign(this,options);}async load(){if(failBasemap)throw new Error('Simulated basemap failure');}}
  class OAuthInfo{constructor(options){Object.assign(this,options);}}
  globalThis.$arcgis={import:async()=>[{},FeatureLayer,MapMock,TileLayer,{watch:()=>{}},Basemap,OAuthInfo,{registerOAuthInfos:infos=>registrations.push(...infos)}]};
  try {
    const startupErrors=[], previousStartupError=console.error;
    console.error=error=>startupErrors.push(error);
    try{
      const startup=import('../app/main.js?test='+scenario);
      await new Promise(resolve=>setImmediate(resolve));
      assert.equal(elements['welcome-dialog'].open,true);
      assert.equal(createdLayers.length,0);
      elements['welcome-continue'].onclick();
      await startup;
    }finally{console.error=previousStartupError;}
    assert.equal(elements['welcome-dialog'].open,false);
    assert.deepEqual({...registrations[0]},{appId:config.oauthClientId,portalUrl:config.portalUrl,popup:true,popupCallbackUrl:new URL('../app/oauth-callback.html',import.meta.url).href,flowType:'authorization-code'});
    assert.equal(createdLayers.length,2);
    if(scenario==='portal'){
      assert.equal(elements.map.map.layers[0].title,'MHFD Boundary');
      assert.equal(elements.map.map.layers[0].visible,true);
      assert.equal(elements.map.map.layers[0].popupEnabled,false);
      assert.equal(elements.map.map.layers[1],theLayer);
    }else assert.equal(elements.map.map.layers[0],theLayer);
    assert.equal(elements['overlay-warnings'].hidden,scenario!=='portal-overlay-failure');
    assert.equal(startupErrors.length,scenario==='portal-overlay-failure'?1:0);
    if(scenario==='portal-overlay-failure')assert.match(elements['overlay-warnings'].children[0].textContent,/Simulated overlay load failure/);
    assert.equal(elements.total.textContent,'18');assert.equal(elements.active.textContent,'6');assert.equal(elements.results.children.length,18);
    assert.match(elements.status.textContent,/^Updated /);
    assert.equal(elements.status.textContent.includes('Counts cover the filtered layer'),false);
    assert.equal(elements['list-note'].hidden,true);
    assert.equal(elements['list-note'].textContent,'');
    assert.equal(elements.map.map.basemap.title,'Topographic');
    assert.equal(elements['basemap-select'].disabled,false);
    const originalLayers=[...elements.map.map.layers];
    elements['basemap-select'].value='aerial';await elements['basemap-select'].onchange();
    assert.equal(elements.map.map.basemap.title,'Aerial');
    assert.equal(elements['scene-basemap-select'].value,'aerial');
    assert.match(elements.map.map.basemap.baseLayers[0].url,/World_Imagery/);
    assert.deepEqual([...elements.map.map.layers],originalLayers);
    elements.save.onclick();assert.equal(JSON.parse([...store.values()][0]).basemap,'aerial');
    failBasemap=true;
    const previousBasemapError=console.error;console.error=()=>{};
    try{elements['basemap-select'].value='topographic';await elements['basemap-select'].onchange();}finally{console.error=previousBasemapError;failBasemap=false;}
    assert.equal(elements.map.map.basemap.title,'Aerial');
    assert.equal(elements['basemap-select'].value,'aerial');
    assert.match(elements.status.textContent,/previous basemap is still available/);
    await elements.results.children[0].children[0].onclick();assert.ok(view.target);assert.equal(elements['project-panel'].hidden,false);assert.equal(elements['project-name'].textContent,'Golden project');assert.equal(elements['detail-fields'].children[0].children[0].textContent,'Status');
    elements['project-open'].onclick();assert.equal(elements['project-back'].inert,false);assert.equal(elements['project-front'].inert,true);assert.ok(elements['project-flipper'].classes.has('flipped'));
    elements['tab-schedule'].onclick();assert.equal(elements['pane-schedule'].hidden,false);assert.equal(elements['pane-overview'].hidden,true);
    assert.equal(elements['schedule-rows'].children.length,2);
    assert.equal(elements['schedule-rows'].children[0].classes.has('schedule-child'),false);
    assert.equal(elements['schedule-rows'].children[1].classes.has('schedule-child'),true);
    assert.equal(elements['schedule-rows'].children[1].children[0].textContent,'Child checkpoint');
    elements['project-back-button'].onclick();assert.equal(elements['project-back'].inert,true);
    elements['project-close'].onclick();assert.equal(elements['project-panel'].hidden,true);assert.ok(removed>0);
    await clicked({});assert.equal(elements['project-name'].textContent,'Golden project');
    assert.equal(hitOptions.include,theLayer);
    await elements['toggle-3d'].onclick();assert.equal(elements['toggle-3d'].attrs['aria-pressed'],'true');assert.equal(elements.map.hidden,true);
    assert.equal(elements.scene.map,elements.map.map);
    assert.equal(elements.scene.map.basemap.title,'Aerial');
    elements['scene-basemap-select'].value='topographic';await elements['scene-basemap-select'].onchange();
    assert.equal(elements['basemap-select'].value,'topographic');
    elements['scene-basemap-select'].value='aerial';await elements['scene-basemap-select'].onchange();
    await elements['toggle-3d'].onclick();assert.equal(elements['toggle-3d'].attrs['aria-pressed'],'false');assert.equal(elements.map.hidden,false);

    elements.search.oninput({target:{value:'Golden'}});await new Promise(r=>setTimeout(r,420));assert.equal(elements.total.textContent,'1');
    await elements.search.listeners.keydown({key:'Enter',preventDefault(){}});assert.equal(elements['project-name'].textContent,'Golden project');
    elements.search.oninput({target:{value:''}});elements['status-filter'].onchange({target:{value:'Active'}});await new Promise(r=>setTimeout(r,420));assert.equal(elements.total.textContent,'6');assert.equal(elements.active.textContent,'6');assert.ok(theLayer.definitionExpression.includes("status = 'Active'"));
    elements.save.onclick();assert.equal(JSON.parse([...store.values()][0]).status,'Active');
    elements.reset.onclick();await new Promise(r=>setTimeout(r,420));assert.equal(elements.total.textContent,'18');assert.equal(store.size,0);
    assert.equal(elements.map.map.basemap.title,'Topographic');
    elements.search.oninput({target:{value:'Missing record'}});await new Promise(r=>setTimeout(r,420));assert.equal(elements.total.textContent,'0');assert.equal(elements.results.children.length,0);
    assert.equal(elements['list-note'].hidden,false);
    assert.match(elements['list-note'].textContent,/No projects match/);
    failQuery=true;const previousError=console.error;console.error=()=>{};
    try{elements.refresh.onclick();await new Promise(r=>setTimeout(r,420));}finally{console.error=previousError;}
    assert.equal(elements.total.textContent,'—');assert.equal(elements.results.children.length,0);assert.equal(elements.status.dataset.error,'true');assert.equal(elements.refresh.disabled,false);
    assert.equal(elements['list-note'].hidden,false);
    assert.match(elements['list-note'].textContent,/Query failed/);
  }finally{config.cardFields=originalCardFields;config.scheduleFields=originalScheduleFields;config.fields=originalFields;}
});
}
