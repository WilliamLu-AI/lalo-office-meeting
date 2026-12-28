// One cloud conversation per desktop window. Input stays live during both
// narration and streamed replies. The player remains the owner of slide position.
function setupLive({ $, position, note, isPlaying, pause, resume, refresh, mouth }) {
  const bridge = window.meetingWindow;
  const dialog = $('callSetup');
  $('tools').querySelector('nav').append($('callTools').content);
  $('caption').append($('liveForm'));
  const pet = $('talk').cloneNode(true);
  pet.id = 'petTalk';
  pet.lastChild.remove();
  $('expand').before(pet);

  let id = 0, call, config;
  $('ask').textContent = '问答';
  $('ask').title = '查看预设问答或复制上下文给编程助手';
  function buttonState() {
    const open = Boolean(call?.stream);
    $('mic').setAttribute('aria-pressed',open);
    $('mic').querySelector('span').textContent = open ? '麦克风开' : '开麦';
    $('mic').title = open ? '关闭麦克风' : '开启麦克风';
    $('mic').disabled = !call?.ready || call.opening;
    $('typeLive').disabled = !call?.ready;
    $('cutLive').disabled = !call?.answering && !call?.sources.size;
    pet.setAttribute('aria-pressed',Boolean(call));
    pet.dataset.listening = open;
    pet.title = call ? (open ? '麦克风开启，点击结束对话' : '结束对话') : '与大肥鱼实时对话';
    pet.setAttribute('aria-label',pet.title);
  }
  function caption(speaker,line) {
    delete $('line').dataset.heard;
    $('speaker').textContent = speaker;
    $('line').textContent = line;
    $('line').scrollTop = $('line').scrollHeight;
  }
  function answerLine() {
    caption('大肥鱼',call.answer);
    if (call.question) $('line').dataset.heard = '你 · ' + call.question;
    $('line').scrollTop = $('line').scrollHeight;
  }
  function idle() {
    if (isPlaying()) return caption('DeepSeek',note());
    caption(call.stream ? '正在听' : '已连接',call.stream ? '随时可以插话，也可以说「继续讲解」。' : '麦克风已关闭。可以打字提问。');
  }
  function showError(message) {
    $('liveError').textContent = message;
    $('liveError').hidden = !message;
  }
  async function configure(error = '') {
    if (document.body.dataset.view === 'pet') $('expand').click();
    config = await bridge.config();
    $('keyState').toggleAttribute('data-ok',config.configured);
    $('keyState').textContent = config.configured ? '已检测到密钥' : '需要百炼密钥';
    $('modelInfo').textContent = config.model + ' · ' + (config.region === 'cn-beijing' ? '北京' : '新加坡') + ' · ' + config.voice;
    $('keyTip').hidden = config.configured;
    $('liveKey').hidden = config.configured && !error;
    $('liveKey').value = '';
    showError(error);
    dialog.showModal();
    (config.configured ? $('beginVoice') : $('liveKey')).focus();
  }
  function start(withMic) {
    if (call) return;
    const key = $('liveKey').value.trim();
    if (!key && !config.configured) {
      $('liveKey').focus();
      return showError('请先填写百炼 API Key。');
    }
    const audio = new AudioContext();
    const analyser = audio.createAnalyser();
    analyser.fftSize = 256;
    analyser.connect(audio.destination);
    call = {id:++id,audio,analyser,withMic,ready:false,opening:false,sources:new Set(),until:0,
      hidden:$('caption').hidden,answering:false,answer:''};
    $('liveKey').value = '';
    dialog.close();
    document.body.dataset.call = 'connecting';
    $('caption').hidden = false;
    refresh();
    buttonState();
    caption('正在连接','正在连接千问实时语音…');
    const session = call;
    audio.resume().catch(() => { if (call === session) finish('无法启动音频输出，请检查播放设备。'); });
    if (!bridge.call(id,'start',{at:position(),key})) finish('请点击按钮重新连接。');
  }
  function releaseMic(session) {
    if (session.capture) {
      session.capture.port.onmessage = null;
      session.capture.disconnect();
      session.capture = null;
    }
    session.input?.close().catch(() => {});
    session.input = null;
    for (const track of session.stream?.getTracks() || []) {
      track.onended = null;
      track.stop();
    }
    session.stream = null;
    $('mic').style.removeProperty('--level');
  }
  async function openMic() {
    const session = call;
    session.opening = true;
    buttonState();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video:false, audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}
      });
      if (session !== call) { stream.getTracks().forEach(t => t.stop()); return; }
      session.stream = stream;
      const input = session.input = new AudioContext({sampleRate:16000});
      await input.audioWorklet.addModule('/capture.js');
      await input.resume();
      if (session !== call) return;
      const capture = session.capture = new AudioWorkletNode(input,'meeting-input');
      const sink = input.createGain();
      sink.gain.value = 0;
      input.createMediaStreamSource(stream).connect(capture).connect(sink).connect(input.destination);
      capture.port.onmessage = ({data}) => {
        if (session !== call || session.stream !== stream) return;
        const samples = new Int16Array(data);
        let peak = 0;
        for (const sample of samples) peak = Math.max(peak,Math.abs(sample));
        $('mic').style.setProperty('--level',Math.min(5,Math.round(peak/1400))+'px');
        bridge.call(session.id,'audio',new Uint8Array(data));
      };
      stream.getAudioTracks()[0].onended = () => {
        if (session !== call) return;
        releaseMic(session);
        buttonState();
        caption('麦克风断开','可以重新开麦，或打字提问。');
      };
      if (!session.answering && !session.sources.size) idle();
    } catch {
      releaseMic(session);
      if (session === call) caption('未能开麦','请检查麦克风和系统权限，点「开麦」重试，或打字提问。');
    } finally {
      session.opening = false;
      if (session === call) buttonState();
    }
  }

  function silence() {
    for (const source of call.sources) {
      source.onended = null;
      source.stop();
      source.disconnect();
    }
    call.sources.clear();
    call.until = 0;
    call.answering = false;
    mouth(null);
    buttonState();
  }
  function enqueue(base64) {
    const session = call, audio = session.audio;
    const pcm = new Int16Array(Uint8Array.from(atob(base64),c => c.charCodeAt(0)).buffer);
    if (!pcm.length) return;
    const buffer = audio.createBuffer(1,pcm.length,24000);
    const channel = buffer.getChannelData(0);
    for (let i=0; i<pcm.length; i++) channel[i] = pcm[i]/32768;
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.connect(session.analyser);
    session.sources.add(source);
    source.onended = () => {
      source.disconnect();
      session.sources.delete(source);
      if (session !== call || session.sources.size) return;
      mouth(null);
      buttonState();
    };
    const startAt = Math.max(audio.currentTime + .012,session.until);
    source.start(startAt);
    session.until = startAt + buffer.duration;
    if (session.sources.size === 1) mouth(session.analyser);
  }
  function interrupt() {
    if (!call) return;
    bridge.call(call.id,'cancel');
    silence();
    caption('DeepSeek',note());
  }
  function finish(error) {
    if (!call) return;
    bridge.call(call.id,'stop');
    silence();
    releaseMic(call);
    call.audio.close().catch(() => {});
    $('caption').hidden = call.hidden;
    $('liveForm').hidden = true;
    $('liveQuestion').value = '';
    $('speaker').textContent = 'DeepSeek';
    delete $('line').dataset.heard;
    call = null;
    delete document.body.dataset.call;
    buttonState();
    refresh();
    if (error) configure(error);
  }
  bridge.onLive(({id,type,data}) => {
    if (id !== call?.id) return;
    switch (type) {
      case 'ready':
        call.ready = true;
        document.body.dataset.call = 'connected';
        buttonState();
        if (call.withMic) { caption('已连接','正在开启麦克风…'); openMic(); }
        else { idle(); $('typeLive').click(); }
        break;
      case 'speech':
        pause();
        silence();
        call.question = '';
        call.answer = '';
        caption('正在听','请说…');
        break;
      case 'heard':
        if (data) {
          call.question = data;
          if (call.answer) answerLine();
          else caption('你',data);
        }
        break;
      case 'thinking':
        caption('大肥鱼','正在思考…');
        break;
      case 'begin':
        pause();
        call.answer = '';
        call.answering = true;
        buttonState();
        break;
      case 'audio':
        try { enqueue(data); } catch { finish('音频格式异常，已停止对话。'); }
        break;
      case 'words':
        call.answer += data;
        answerLine();
        break;
      case 'cancelled': silence(); idle(); break;
      case 'done': call.answering = false; buttonState(); break;
      case 'resume': silence(); resume(); break;
      case 'error': finish(data); break;
    }
  });
  $('talk').onclick = () => configure();
  pet.onclick = () => call ? finish() : configure();
  $('dismissCall').onclick = () => dialog.close();
  dialog.onclose = () => { $('liveKey').value = ''; if (!call) refresh(); };
  $('beginText').onclick = () => start(false);
  $('beginVoice').onclick = () => start(true);
  $('liveKey').onkeydown = e => { if (e.key === 'Enter') start(true); };
  $('mic').onclick = () => {
    if (!call.stream) return openMic();
    releaseMic(call);
    buttonState();
    if (!call.answering && !call.sources.size) idle();
  };
  $('cutLive').onclick = () => { interrupt(); idle(); };
  $('hangup').onclick = () => finish();
  $('typeLive').onclick = () => {
    $('liveForm').hidden = !$('liveForm').hidden;
    if (!$('liveForm').hidden) $('liveQuestion').focus();
  };
  $('dismissText').onclick = () => { $('liveForm').hidden = true; };
  $('liveForm').onsubmit = e => {
    e.preventDefault();
    const text = $('liveQuestion').value.trim();
    if (!call?.ready || !text) return;
    pause();
    silence();
    call.answer = '';
    call.question = text;
    $('liveForm').hidden = true;
    $('liveQuestion').value = '';
    caption('你',text);
    bridge.call(call.id,'text',text);
  };
  window.addEventListener('pagehide',() => finish());
  buttonState();
  return {
    active: () => Boolean(call) || dialog.open,
    interrupt,
    update() { if (call) bridge.call(call.id,'step',position()); }
  };
}
