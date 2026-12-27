// Optional host for one generated meeting. No web server or background daemon.
const { app, BrowserWindow, ipcMain, screen, session } = require('electron');
const { join, isAbsolute } = require('node:path');
const file = process.argv.at(-1);
if (!file || !isAbsolute(file) || !/\.html$/i.test(file)) app.exit(1);
app.setName('Lalo Office Meeting');
app.on('window-all-closed', () => app.quit());

app.whenReady().then(async () => {
  const isolated = session.fromPartition('lalo-meeting');
  isolated.setPermissionRequestHandler((_contents, _permission, answer) => answer(false));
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
  await win.loadFile(file);
  win.showInactive();
}).catch(error => { console.error(error.message); app.exit(1); });
