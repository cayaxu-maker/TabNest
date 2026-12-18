const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const opened=[],handlers={};
const listener=k=>({addListener:f=>handlers[k]=f});
class Anchor {hasAttribute(k){return k==='href'}}
const sender={tab:{id:7,windowId:12},frameId:0,id:'self',url:'https://example.org/list'};
const chrome={tabs:{onUpdated:listener('update'),create:async o=>opened.push(o)},
 action:{onClicked:listener('toggle'),setBadgeText:async()=>{},setTitle:async()=>{},setBadgeBackgroundColor:async()=>{}},
 scripting:{executeScript:async o=>[{result:o.func()}]},
 runtime:{id:'self',onMessage:listener('msg'),sendMessage:async m=>handlers.msg(m,sender)}};
const window={addEventListener:(k,f)=>handlers[k]=f,removeEventListener:k=>delete handlers[k]};
vm.runInNewContext(fs.readFileSync(__dirname+'/worker.js','utf8'),{HTMLAnchorElement:Anchor,chrome,URL,window,location:{href:sender.url}});
function click(href,props={}){
 const a=Object.assign(new Anchor(),{href});
 handlers.click({isTrusted:true,button:0,detail:1,composedPath:()=>[a],preventDefault(){},stopImmediatePropagation(){},...props});
}
(async()=>{
 const toggle=()=>handlers.toggle({...sender.tab,url:sender.url});
 assert(!handlers.click); await toggle();
 for(let i=0;i<10;i++) click('https://example.org/'+i);
 for(const url of ['javascript:void(0)','file:///a','data:,a','https://a:b@example.org/',sender.url+'#test'])click(url);
 for(const prop of [{button:1},{isTrusted:false},{metaKey:true},{ctrlKey:true},{detail:0}])click('https://example.net/',prop);
 handlers.msg({open:'chrome://settings'},sender);
 handlers.msg({open:'https://example.net/'},{...sender,frameId:2});
 assert.equal(opened.length,10);assert(opened.every(t=>!t.active&&t.windowId===12));
 await toggle();assert(!handlers.click);await toggle();handlers.pagehide();assert(!handlers.click);
 console.log('PASS');
})();
