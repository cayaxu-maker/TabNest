// Runs in the isolated world of the current top-level document only.
function toggle() {
  if (globalThis.tabNestStop) {
    globalThis.tabNestStop();
    return false;
  }
  function stop() {
    window.removeEventListener('click', click, true);
    window.removeEventListener('pagehide', stop);
    delete globalThis.tabNestStop;
  }
  function click(e) {
    if (!e.isTrusted || e.defaultPrevented || e.button !== 0 || !e.detail ||
        e.altKey || e.ctrlKey || e.shiftKey || e.metaKey || !chrome.runtime?.id) return;
    const path = e.composedPath();
    const a = path.find(n => n instanceof HTMLAnchorElement);
    if (!a || !a.hasAttribute('href') || a.hasAttribute('download') ||
        path.some(n => n.isContentEditable || n.matches?.('button,input,textarea,select,[role=button]'))) return;
    let url;
    try { url = new URL(a.href); } catch { return; }
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
        url.href.split('#')[0] === location.href.split('#')[0]) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    chrome.runtime.sendMessage({open:url.href}).catch(stop);
  }
  window.addEventListener('click', click, true);
  window.addEventListener('pagehide', stop);
  globalThis.tabNestStop = stop;
  return true;
}

async function indicate(tabId, state) {
  const titles = {ON:'已开启，再点关闭', '':'在此页开启后台打开', '!':'此页不可用或打开失败，请重试'};
  await Promise.all([
    chrome.action.setBadgeText({tabId,text:state}),
    chrome.action.setTitle({tabId,title:'TabNest · '+titles[state]}),
    chrome.action.setBadgeBackgroundColor({tabId,color:state==='!'?'#B63421':'#006857'})
  ]).catch(()=>{});
}
chrome.action.onClicked.addListener(async tab => {
  try {
    if (!/^https?:\/\//.test(tab.url)) throw Error();
    const [frame] = await chrome.scripting.executeScript({target:{tabId:tab.id},func:toggle});
    await indicate(tab.id,frame.result?'ON':'');
  } catch { await indicate(tab.id,'!'); }
});
chrome.tabs.onUpdated.addListener((id,changes)=>{
  if (changes.status==='loading') indicate(id,'');
});
chrome.runtime.onMessage.addListener((msg,sender)=>{
  if (sender.id!==chrome.runtime.id || !sender.tab || sender.frameId!==0 ||
      !/^https?:\/\//.test(sender.url) || typeof msg?.open!=='string') return;
  let url;
  try { url=new URL(msg.open); } catch { return; }
  if (!['http:','https:'].includes(url.protocol) || url.username || url.password) return;
  chrome.tabs.create({url:url.href,active:false,windowId:sender.tab.windowId})
    .catch(()=>indicate(sender.tab.id,'!'));
});
