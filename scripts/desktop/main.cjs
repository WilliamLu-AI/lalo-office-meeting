// Optional host for one generated meeting. No web server or background daemon.
const { app, BrowserWindow, ipcMain, screen, session, protocol } = require('electron');
const { readFileSync } = require('node:fs');
const { settings, connect } = require('./realtime.cjs');
const { join, isAbsolute } = require('node:path');
const file = process.argv.at(-1);
if (!file || !isAbsolute(file) || !/\.html$/i.test(file)) app.exit(1);
app.setName('Lalo Office Meeting');
protocol.registerSchemesAsPrivileged([{scheme:'lalo',privileges:{standard:true,secure:true,supportFetchAPI:true}}]);
app.on('window-all-closed', () => app.quit());

app.whenReady().then(async () => {
  const isolated = session.fromPartition('lalo-meeting');
  const { desktopMeeting } = await import('../meeting.mjs');
  const meeting = desktopMeeting(file);
  const home = 'lalo://meeting/';
  isolated.protocol.handle('lalo', request => {
    if (request.url === home) return new Response(meeting.html,{headers:{'Content-Type':'text/html; charset=utf-8'}});
    if (request.url === home+'capture.js') return new Response(readFileSync(join(__dirname,'../../assets/capture.js')),
      {headers:{'Content-Type':'text/javascript'}});
    return new Response(null,{status:404});
  });
  isolated.webRequest.onBeforeRequest({ urls:['http://*/*','https://*/*','ws://*/*','wss://*/*'] },
    (_details, reply) => reply({cancel:true}));
  const win = new BrowserWindow({
    width:880, height:520, show:false, frame:false, transparent:true,
    backgroundColor:'#00000000', hasShadow:false, resizable:false, fullscreenable:false,
    autoHideMenuBar:true, title:'Lalo Office Meeting',
    webPreferences:{
      preload:join(__dirname,'preload.cjs'), sandbox:true, nodeIntegration:false,
      contextIsolation:true, session:isolated, backgroundThrottling:false
    }
  });
  win.webContents.setWindowOpenHandler(() => ({action:'deny'}));
  win.webContents.on('will-navigate', event => event.preventDefault());
  win.webContents.on('will-attach-webview', event => event.preventDefault());
  const config = settings();
  let call, current;
  function endCall() {
    current = null;
    call?.close();
    call = null;
  }
  const canCapture = (contents,permission) => Boolean(call) && permission === 'media' &&
    contents === win.webContents && contents.getURL() === home;
  isolated.setPermissionCheckHandler((contents,permission,_origin,details) =>
    canCapture(contents,permission) && details.mediaType === 'audio');
  isolated.setPermissionRequestHandler((contents,permission,answer,details) =>
    answer(canCapture(contents,permission) && details.mediaTypes?.length === 1 && details.mediaTypes[0] === 'audio'));
  win.webContents.on('did-start-navigation',endCall);
  win.webContents.on('render-process-gone',endCall);
  win.on('closed',endCall);
  const saved = new Map();
  let mode, scale = 1;
  function layout(next, change = 0) {
    const prev = win.getBounds();
    if (mode) saved.set(mode,prev);
    const area = (mode ? screen.getDisplayMatching(prev)
      : screen.getDisplayNearestPoint(screen.getCursorScreenPoint())).workArea;
    const { x, y, width:w, height:h } = area;
    if (change) scale = Math.max(.75,Math.min(1.4,scale + change));
    const ratio = next === 'pet' ? .68 : next === 'room' ? 1671/941 : 1.65;
    const desired = next === 'pet' ? 284 : next === 'room' ? h * .91 : Math.min(560,h * .72) * scale;
    const height = Math.round(Math.min(desired,h-12,(w-12)/ratio));
    const width = Math.round(height*ratio);
    const last = saved.get(next);
    const right = last ? last.x+last.width : x+w-24;
    const bottom = last ? last.y+last.height : y+h-24;
    const center = !last && next === 'room';
    const left = center ? x+(w-width)/2 : right-width;
    const top = center ? y+(h-height)/2 : bottom-height;
    mode = next;
    win.setBounds({width,height,x:Math.round(Math.max(x,Math.min(left,x+w-width))),
      y:Math.round(Math.max(y,Math.min(top,y+h-height)))});
    win.setAlwaysOnTop(mode !== 'room','floating');
    if (mode === 'room') {
      if (process.platform === 'win32' || process.platform === 'linux') win.setShape([]);
      win.setIgnoreMouseEvents(false);
    }
  }
  layout('board');
  const listen = (key,handler) => ipcMain.on('meeting:'+key,(event,value) => {
    if (!win.isDestroyed() && event.senderFrame === win.webContents.mainFrame) handler(value);
  });
  ipcMain.handle('meeting:config',event => {
    if (event.senderFrame !== win.webContents.mainFrame) return;
    return {configured:Boolean(config.key),model:config.model,region:config.region,voice:config.voice};
  });
  listen('call',({id,kind,value}) => {
    if (win.webContents.getURL() !== home || !Number.isSafeInteger(id)) return;
    if (kind === 'start') {
      endCall();
      current = id;
      const emit = (type,data) => {
        if (current !== id || win.isDestroyed()) return;
        win.webContents.send('meeting:live',{id,type,data});
        if (type === 'error') endCall();
      };
      try {
        const key = value.key?.trim() || config.key;
        call = connect({...config,key},meeting.deck,value.at,emit);
      } catch { emit('error','请检查百炼密钥、实时模型和地域配置。'); }
    } else if (current === id) {
      if (kind === 'stop') endCall();
      else call?.send(kind,value);
    }
  });
  listen('view',next => {
    if (['board','pet','room'].includes(next)) layout(next);
    else if (mode === 'board' && ['larger','smaller'].includes(next)) layout('board',next === 'larger' ? .1 : -.1);
    else if (next === 'close') win.close();
  });
  listen('shape',rects => {
    if (process.platform === 'darwin' || mode === 'room') return;
    if (Array.isArray(rects) && rects.length <= 4096 && rects.every(rect =>
      ['x','y','width','height'].every(k => Number.isSafeInteger(rect?.[k]) && Math.abs(rect[k]) < 32768))) {
      win.setShape(rects);
    }
  });
  listen('passthrough',ignore => {
    if (process.platform === 'darwin') win.setIgnoreMouseEvents(mode !== 'room' && ignore === true, { forward:true });
  });
  win.on('closed', () => app.quit());
  await win.loadURL(home);
  win.showInactive();
}).catch(error => { console.error(error.message); app.exit(1); });
