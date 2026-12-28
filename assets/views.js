// Move the existing controls. The opener always owns the single playback clock.
function setupViews(stage, keydown, onMove) {
  const native = window.meetingWindow;
  const panel = document.getElementById('panel');
  const mouth = document.getElementById('mouth');
  const $ = id => stage.ownerDocument.getElementById(id);
  const back = document.getElementById('return');
  let popup, opening = false, near = false;
  let boardSize = [800,490];

  function view(mode) {
    const doc = stage.ownerDocument;
    const room = mode === 'room';
    if (doc.body.dataset.view === 'room') near = $('scene').classList.contains('near');
    $('scene').classList.toggle('near', room && near);
    doc.body.dataset.view = mode;
    $('float').textContent = room ? '悬浮讲解' : '会议室';
    $('float').title = room ? '在其他窗口上方讲解' : '返回完整会议室';
    (room ? $('scene') : $('actor')).append(mouth);
    if (native) native.view(mode);
    onMove();
  }
  function restore() {
    if (!popup) return;
    popup = null;
    if (panel.open) panel.close();
    document.body.prepend(stage,panel);
    back.hidden = true;
    view('room');
  }
  function room() {
    if (popup) {
      const child = popup;
      restore();
      child.close();
    } else view('room');
  }
  async function float() {
    if (opening) return;
    if (native) return view('board');
    opening = true;
    try {
      const child = await window.documentPictureInPicture.requestWindow({
        width:boardSize[0], height:boardSize[1]
      });
      popup = child;
      child.addEventListener('pagehide',restore,{once:true});
      child.addEventListener('keydown',keydown);
      child.document.documentElement.lang = document.documentElement.lang;
      child.document.title = document.title;
      child.document.head.append(document.querySelector('style').cloneNode(true));
      child.document.body.dataset.host = 'pip';
      child.document.body.append(stage,panel);
      back.hidden = false;
      view('board');
    } catch {
      if (popup) room();
      view('board');
      $('state').textContent = '当前浏览器未能打开画中画，已在本页显示。';
    } finally { opening = false; }
  }
  function resizePopup(w,h) {
    if (!popup) return;
    try {
      popup.resizeTo(w+popup.outerWidth-popup.innerWidth, h+popup.outerHeight-popup.innerHeight);
    } catch { /* The browser may reserve resizing for its own window frame. */ }
  }
  document.body.dataset.host = native ? 'desktop' : 'browser';
  $('float').onclick = () => stage.ownerDocument.body.dataset.view === 'room' ? float() : room();
  $('bringBack').onclick = room;
  $('compact').onclick = () => {
    if (popup) boardSize = [popup.innerWidth,popup.innerHeight];
    view('pet');
    resizePopup(218,306);
  };
  $('expand').onclick = () => { view('board'); resizePopup(...boardSize); };
  $('smaller').onclick = () => native?.view('smaller');
  $('larger').onclick = () => native?.view('larger');
  stage.querySelectorAll('.quit').forEach(button => button.onclick = () => native?.view('close'));
  if (document.body.dataset.view === 'pet') view('pet');
  else if (native) view('board');
}
