// Adapted from Lalo Office. One projected page can have several spoken steps.
(() => {
  'use strict';
  const stage = document.querySelector('main');
  const $ = id => stage.ownerDocument.getElementById(id);
  const el = (tag, text = '', cls = '') => {
    const item = document.createElement(tag);
    item.textContent = text;
    item.className = cls;
    return item;
  };
  const deck = JSON.parse($('deck').textContent);
  const clips = JSON.parse($('audio').textContent);
  const pages = deck.slides;
  const kinds = { cards:'要点', flow:'流程', table:'对照', bars:'数据', architecture:'架构', sequence:'时序' };
  const steps = pages.flatMap((p, page) => p.notes.map((note, index) => ({ page, index, note })));
  const first = pages.map((_, page) => steps.findIndex(s => s.page === page));
  const synth = window.speechSynthesis;
  const sound = new Audio();
  const rates = [1, 1.25, 1.5, 0.8];
  let at = 0, rate = 0, ticket = 0, playing = false, phase = 'start', clip = -1;
  let currentSpeech, context, meter, frame;
  let live, liveMeter;
  const syncSnack = setupSnack(stage, () => playing || live?.active());
  document.title = deck.title + ' · Lalo Office';
  document.documentElement.lang = deck.lang;
  $('topic').textContent = deck.title;

  function picture(p) {
    const box = $('visual');
    box.replaceChildren();
    const point = (i, cls, ...items) => {
      const b = el('button', '', cls);
      b.append(...items);
      b.dataset.index = i;
      b.onclick = () => go(first[steps[at].page] + i);
      return b;
    };
    const columns = row => row.map(cell => el('span', cell));
    if (p.kind === 'table') {
      box.style.setProperty('--cols', p.columns.length);
      const head = el('div', '', 'row columns');
      head.append(...columns(p.columns));
      box.append(head, ...p.rows.map((row,i) => point(i, 'row', ...columns(row))));
    } else if (p.kind === 'bars') {
      const max = Math.max(...p.values) || 1;
      p.nodes.forEach((label,i) => {
        const track = el('i');
        track.style.setProperty('--value', (p.values[i] / max * 100) + '%');
        box.append(point(i, 'bar', el('span',label), track, el('b',p.values[i] + ' ' + p.unit)));
      });
    } else if (p.kind === 'sequence') {
      p.edges.forEach(([a,b],i) => box.append(point(i, 'exchange',
        el('span',i+1,'num'), el('b',p.nodes[a-1] + ' → ' + p.nodes[b-1]), el('small',p.labels[i]))));
    } else if (p.kind === 'architecture') {
      const group = el('div','','network');
      p.nodes.forEach((label,i) => {
        const out = p.edges.filter(([a]) => a === i+1).map(([,b]) => p.nodes[b-1]);
        const links = out.length ? '→ ' + out.join(' / ') : '← ' +
          p.edges.filter(([,b]) => b === i+1).map(([a]) => p.nodes[a-1]).join(' / ');
        group.append(point(i, '', el('strong',label), el('small',links.trim().length > 1 ? links : '')));
      });
      box.append(group);
    } else {
      const flow = p.kind === 'flow';
      const group = flow ? el('div','','flow') : box;
      p.nodes.forEach((label,i) => group.append(point(i, flow ? '' : 'card',
        el('span',String(i+1).padStart(2,'0'),'num'), el('strong',label), el('small',p.labels?.[i]))));
      if (flow) box.append(group);
    }
  }

  pages.forEach((p, i) => {
    const tab = el('button');
    tab.title = p.title;
    tab.setAttribute('aria-label', p.title);
    tab.onclick = () => go(first[i]);
    $('tabs').append(tab);
  });
  function draw() {
    const { page, index, note } = steps[at], p = pages[page];
    if ($('visual').dataset.page !== String(page)) {
      $('visual').dataset.page = page;
      picture(p);
    }
    $('heading').textContent = p.title;
    $('type').textContent = kinds[p.kind];
    $('counter').textContent = (page+1) + ' / ' + pages.length;
    $('line').textContent = note;
    live?.update();
    $('line').scrollTop = 0;
    $('prev').disabled = page === 0;
    $('next').disabled = page === pages.length-1;
    $('step').disabled = at === steps.length-1;
    [...$('tabs').children].forEach((tab,i) => tab.setAttribute('aria-current',i === page));
    $('visual').querySelectorAll('button').forEach(btn => {
      const selected = Number(btn.dataset.index) === index;
      btn.setAttribute('aria-current',selected);
      if (selected) {
        const area = $('visual'), rect = btn.getBoundingClientRect(), bounds = area.getBoundingClientRect();
        if (rect.bottom > bounds.bottom || rect.top < bounds.top) area.scrollTop += rect.top - bounds.top - 3;
      }
    });
    controls();
  }
  function controls(message = '') {
    syncSnack();
    $('petPlay').textContent = playing ? 'Ⅱ' : '▶';
    $('petPlay').title = playing ? '暂停' : '播放';
    $('play').textContent = playing ? '暂停' : phase === 'end' ? '再听一遍' : phase === 'start' ? '开始讲解' : '继续讲解';
    const { page, index } = steps[at];
    $('state').toggleAttribute('data-alert',Boolean(message));
    $('state').textContent = message || (phase === 'end' ? '讲解结束' :
      '第 ' + (index+1) + ' / ' + pages[page].notes.length + ' 步 · ' +
      (playing ? '正在讲解' : phase === 'start' ? '点击投屏上的要点可以跳到对应讲解' : '已暂停'));
  }

  // The mouth follows the actual volume envelope of embedded speech.
  const pen = $('mouth').getContext('2d'), samples = new Uint8Array(256);
  let frameOwner = window;
  function animate() {
    pen.clearRect(0,0,160,112);
    const active = liveMeter || (playing && meter);
    if (!active) return;
    active.getByteTimeDomainData(samples);
    const energy = samples.reduce((sum,x) => sum + (x-128)**2, 0) / samples.length;
    const opening = Math.min(1, Math.sqrt(energy) / 15);
    if (opening > .07) {
      pen.beginPath();
      pen.ellipse(80,41+opening*8,49,opening*22,0,0,2*Math.PI);
      pen.fillStyle = '#531d26';
      pen.fill();
      pen.beginPath();
      pen.ellipse(80,41+opening*19,31,opening*8,0,0,2*Math.PI);
      pen.fillStyle = '#b3595f';
      pen.fill();
    }
    const line = $('line');
    if (!liveMeter && sound.duration) line.scrollTop = (line.scrollHeight-line.clientHeight) * sound.currentTime/sound.duration;
    frameOwner = stage.ownerDocument.defaultView;
    frame = frameOwner.requestAnimationFrame(animate);
  }
  function stop() {
    ticket++;
    playing = false;
    sound.onended = sound.onerror = null;
    sound.pause();
    if (currentSpeech) {
      currentSpeech = null;
      synth.cancel();
    }
    frameOwner.cancelAnimationFrame(frame);
    pen.clearRect(0,0,160,112);
    if (phase === 'playing') phase = 'paused';
    controls();
  }
  function go(target, read = playing) {
    if (!steps[target]) return;
    live?.interrupt();
    stop();
    at = target;
    clip = -1;
    phase = 'paused';
    draw();
    if (read) play();
  }
  function play() {
    live?.interrupt();
    if (phase === 'end') go(0,false);
    const id = ++ticket;
    playing = true;
    phase = 'playing';
    controls();
    const complete = () => {
      if (id !== ticket) return;
      if (at+1 < steps.length) go(at+1,true);
      else {
        stop();
        phase = 'end';
        controls();
      }
    };
    const unavailable = () => {
      if (id !== ticket) return;
      stop();
      $('caption').hidden = false;
      $('subs').setAttribute('aria-pressed',true);
      controls('本机语音暂不可用，请看字幕，点「下一步」继续。');
    };
    if (clips[at]) {
      if (clip !== at) {
        sound.src = 'data:audio/wav;base64,' + clips[at];
        clip = at;
      }
      if (!context && window.AudioContext) {
        context = new AudioContext();
        meter = context.createAnalyser();
        meter.fftSize = 256;
        context.createMediaElementSource(sound).connect(meter).connect(context.destination);
      }
      context?.resume().catch(unavailable);
      sound.playbackRate = rates[rate];
      sound.onended = complete;
      sound.onerror = unavailable;
      sound.play().catch(unavailable);
      animate();
    } else {
      const lang = deck.lang.toLowerCase();
      const voices = synth?.getVoices().filter(v => v.localService) ?? [];
      const voice = voices.find(v => v.lang.toLowerCase() === lang) ??
        voices.find(v => v.lang.toLowerCase().split('-')[0] === lang.split('-')[0]);
      if (!voice) return unavailable();
      const msg = new SpeechSynthesisUtterance(steps[at].note);
      currentSpeech = msg;
      msg.voice = voice;
      msg.lang = deck.lang;
      msg.rate = rates[rate];
      msg.onend = complete;
      msg.onerror = unavailable;
      msg.onboundary = e => {
        if (ticket !== id) return;
        const line = $('line');
        line.scrollTop = (line.scrollHeight-line.clientHeight) * e.charIndex / msg.text.length;
      };
      synth.speak(msg);
    }
  }

  function panel(ask) {
    stop();
    const { page,index,note } = steps[at], p = pages[page];
    const body = $('content');
    $('panelTitle').textContent = ask ? '追问大肥鱼' : '查看依据';
    body.replaceChildren(el('h3',p.title),el('p',note));
    if (ask) {
      for (const [q,a] of p.qa || []) {
        const item = el('details');
        item.append(el('summary',q),el('p',a));
        body.append(item);
      }
      const prompt = el('textarea');
      prompt.placeholder = '你想进一步了解什么？';
      prompt.setAttribute('aria-label','你的问题');
      const copy = el('button','复制问题和上下文');
      const hint = el('p','把问题粘贴回原编程对话，让当前 Agent 接着回答。此页面不会自动发送。');
      copy.onclick = async () => {
        if (!prompt.value.trim()) return prompt.focus();
        const msg = '关于《' + deck.title + '》第' + (page+1) + '页第' + (index+1) +
          '步「' + p.title + '」，刚才讲到“' + note + '”。我的问题是：' + prompt.value.trim();
        try {
          await navigator.clipboard.writeText(msg);
          hint.textContent = '已复制。粘贴到原对话即可追问。';
        } catch {
          const output = el('textarea');
          output.readOnly = true;
          output.value = msg;
          hint.replaceChildren('请手动复制到原对话。',output);
          output.select();
        }
      };
      body.append(prompt,copy,hint);
    } else {
      body.append(el('h3','本页依据'),el('p',p.basis));
    }
    $('panel').showModal();
    syncSnack();
  }
  $('play').onclick = () => playing ? stop() : play();
  $('next').onclick = () => go(first[steps[at].page+1]);
  $('prev').onclick = () => go(first[steps[at].page-1]);
  $('step').onclick = () => go(at+1);
  $('source').onclick = () => panel(false);
  $('ask').onclick = () => panel(true);
  $('close').onclick = () => $('panel').close();
  $('speed').onclick = () => {
    rate = (rate+1) % rates.length;
    $('speed').textContent = rates[rate] + '×';
    sound.playbackRate = rates[rate];
    if (playing && currentSpeech) go(at,true);
  };
  $('zoom').onclick = () => {
    $('zoom').textContent = $('scene').classList.toggle('near') ? '回到座位' : '走近看';
    draw();
  };
  $('subs').onclick = () => {
    $('caption').hidden = !$('caption').hidden;
    $('subs').setAttribute('aria-pressed',!$('caption').hidden);
  };
  function keydown(e) {
    if ($('callSetup')?.open || e.target.tagName === 'INPUT') return;
    if ($('panel').open || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowRight') $('next').click();
    else if (e.key === 'ArrowLeft') $('prev').click();
    else if (e.code === 'Space' && e.target.tagName !== 'BUTTON') $('play').click();
    else return;
    e.preventDefault();
  }
  window.addEventListener('keydown',keydown);
  window.addEventListener('pagehide',stop);
  $('petPlay').onclick = () => $('play').click();
  if (window.meetingWindow?.onLive) {
    live = setupLive({
      $, position:() => at, note:() => steps[at].note, isPlaying:() => playing,
      pause:stop, resume:play, refresh:draw,
      mouth(analyser) {
        if (analyser === liveMeter) return;
        frameOwner.cancelAnimationFrame(frame);
        liveMeter = analyser;
        animate();
      }
    });
  }
  setupViews(stage, keydown, () => {
    frameOwner.cancelAnimationFrame(frame);
    syncSnack();
    if (liveMeter || (playing && meter)) animate();
  });
  synth?.getVoices();
  draw();
})();
