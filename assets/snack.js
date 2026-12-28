// Each cel is registered to the same shoe baseline. Transparent gutters in
// the source illustration are uneven, so each row and column has its own origin.
function setupSnack(stage, isPlaying) {
  const sheet = document.getElementById('snackSheet');
  const actor = document.getElementById('actor');
  const panel = document.getElementById('panel');
  const canvas = document.getElementById('snack');
  const ctx = canvas.getContext('2d');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const columns = [32, 315, 599, 881], rows = [3, 316, 629, 949];
  const {width, height} = canvas;

  // [cel, hold in milliseconds]. Let her sit quietly between snacks.
  const peek = [[0,900],[2,120],[1,720],[2,120],[3,780],[0,300]];
  const snack = [[4,340],[5,360],[6,740],[7,320],[8,400],[9,960],[10,320],[11,620]];
  const caught = [[12,560],[13,920],[14,540],[15,1300]];
  const content = [[12,520],[11,800],[14,440],[15,1600]];
  const rest = [[0,4200],[2,120],[0,3600],[1,750],[0,3800],[2,120],[0,5200]];
  let owner = window, timer;

  function pose(index) {
    const x = columns[index % columns.length], y = rows[Math.floor(index / columns.length)];
    ctx.clearRect(0,0,width,height);
    ctx.drawImage(sheet,x,y,width,height,0,0,width,height);
    actor.dataset.pose = index;
  }
  function sit(surprised = true) {
    if (motion.matches) return pose(6);
    const sequence = [...peek, ...snack, ...(surprised ? caught : content), ...rest];
    let i = 0;
    function advance() {
      if (i === sequence.length) return sit(!surprised);
      const [index,hold] = sequence[i++];
      pose(index);
      timer = owner.setTimeout(advance,hold);
    }
    advance();
  }
  function sync() {
    owner.clearTimeout(timer);
    delete actor.dataset.pose;
    const doc = stage.ownerDocument;
    const view = doc.body.dataset.view;
    if (isPlaying() || panel.open || view === 'room' || !sheet.naturalWidth) return;
    // The opener can be backgrounded while the PiP window is visible.
    owner = doc.defaultView;
    timer = owner.setTimeout(sit, view === 'pet' ? 0 : 8000);
  }
  sheet.addEventListener('load',sync);
  motion.addEventListener('change',sync);
  panel.addEventListener('close',sync);
  return sync;
}
