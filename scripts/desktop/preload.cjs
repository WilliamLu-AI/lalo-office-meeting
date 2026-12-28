const { contextBridge, ipcRenderer } = require('electron');
const send = (name,value) => ipcRenderer.send('meeting:'+name,value);
contextBridge.exposeInMainWorld('meetingWindow',{
  view: mode => send('view',mode),
  config: () => ipcRenderer.invoke('meeting:config'),
  call(id,kind,value) {
    if (kind === 'start' && !navigator.userActivation.isActive) return false;
    send('call',{id,kind,value});
    return true;
  },
  onLive(callback) {
    ipcRenderer.on('meeting:live',(_event,packet) => callback(packet));
  }
});

// Let the OS route clicks through the transparent space, including the area
// between the presenter's hand and skirt. Work in device-independent pixels.
window.addEventListener('DOMContentLoaded', () => {
  const actor = document.getElementById('actor');
  const portrait = document.getElementById('portrait');
  const snack = document.getElementById('snack');
  const panel = document.getElementById('panel');
  const setup = document.getElementById('callSetup');
  let regions = [], ignoring = false;
  const regionsOf = () => document.querySelectorAll('#board,#caption,#tools nav,#state,#petBar');
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d',{willReadFrequently:true});
  function measure() {
    regions = [];
    if (document.body.dataset.view !== 'room' && !panel.open && !setup.open) {
      for (const element of regionsOf()) {
        const rect = element.getBoundingClientRect();
        if (!rect.width || !rect.height) continue;
        const x = Math.floor(rect.left), y = Math.floor(rect.top);
        regions.push({x,y,width:Math.ceil(rect.right)-x,height:Math.ceil(rect.bottom)-y});
      }
      const pose = actor.hasAttribute('data-pose') ? snack : portrait;
      if (pose === snack || portrait.naturalWidth) {
        const {left,top,width,height} = pose.getBoundingClientRect();
        const w = canvas.width = Math.round(width), h = canvas.height = Math.round(height);
        if (w && h) {
          ctx.drawImage(pose,0,0,w,h);
          const rgba = ctx.getImageData(0,0,w,h).data;
          for (let y=0; y<h; y+=2) {
            let start = -1;
            for (let x=0; x<=w; x++) {
              const i = (y*w+x)*4 + 3;
              const visible = x<w && (rgba[i]>18 || rgba[i+w*4]>18);
              if (visible && start<0) start=x;
              if (!visible && start>=0) {
                regions.push({x:Math.round(left)+start-1,y:Math.round(top)+y-1,width:x-start+2,height:4});
                start = -1;
              }
            }
          }
        }
      }
    }
    if (process.platform === 'darwin') {
      ignoring = false;
      send('passthrough',false);
    } else send('shape',regions);
  }
  if (process.platform === 'darwin') {
    document.addEventListener('mousemove',event => {
      const ignore = regions.length>0 && !regions.some(r => event.clientX>=r.x && event.clientX<r.x+r.width &&
        event.clientY>=r.y && event.clientY<r.y+r.height);
      if (ignore !== ignoring) {
        ignoring = ignore;
        send('passthrough',ignore);
      }
    });
  }
  const observer = new ResizeObserver(measure);
  observer.observe(actor);
  for (const element of regionsOf()) observer.observe(element);
  portrait.addEventListener('load',measure);
  new MutationObserver(measure).observe(actor,{attributes:true,attributeFilter:['data-pose']});
  new MutationObserver(measure).observe(panel,{attributes:true,attributeFilter:['open']});
  new MutationObserver(measure).observe(setup,{attributes:true,attributeFilter:['open']});
  new MutationObserver(measure).observe(document.body,{attributes:true,attributeFilter:['data-view']});
  window.addEventListener('resize',measure);
  measure();
});
