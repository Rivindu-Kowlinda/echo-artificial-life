// Local capture utility; not imported by the application or its production entry.
// Records the real Canvas/WebGL stream, without changing simulation state.
const controls = document.createElement('aside');
controls.setAttribute('aria-label', 'Local portfolio capture');
controls.style.cssText = 'position:fixed;z-index:10000;right:18px;top:92px;padding:12px;background:#15201fee;border:1px solid #637b70;color:#d8ddd6;font:12px monospace;display:flex;gap:8px;align-items:center';
const status = document.createElement('span');
status.setAttribute('role', 'status');
status.textContent = 'Canvas capture · 12 seconds';
const buttons = [];
for (const kind of ['brain', 'ecosystem']) {
  const button = document.createElement('button');
  button.textContent = `Record ${kind} canvas`;
  button.onclick = () => record(kind);
  buttons.push(button);
  controls.append(button);
}
controls.append(status);
document.body.append(controls);
function record(kind) {
  const selector = kind === 'brain' ? '.spectator .brain-canvas canvas' : '.spectator .world canvas';
  const canvas = document.querySelector(selector);
  if (!(canvas instanceof HTMLCanvasElement)) {
    status.textContent = `Open Spectator → ${kind === 'brain' ? 'Inside the brain' : 'Ecosystem documentary'} first.`;
    return;
  }
  let stream;
  try {
    const mimeType = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/mp4'].find(type => MediaRecorder.isTypeSupported(type));
    if (!mimeType) throw new Error('No supported video recorder codec');
    stream = canvas.captureStream(30);
    const recorder = new MediaRecorder(stream, {mimeType, videoBitsPerSecond:12000000});
    const chunks = [];
    const started = performance.now();
    buttons.forEach(b => b.disabled = true);
    status.textContent = `Recording ${kind}…`;
    recorder.ondataavailable = e => { if(e.data.size) chunks.push(e.data); };
    recorder.onerror = e => { status.textContent = `Recording failed: ${e.error?.message ?? 'unknown error'}`; stream.getTracks().forEach(t => t.stop()); buttons.forEach(b => b.disabled = false); };
    recorder.onstop = () => {
      stream.getTracks().forEach(t => t.stop());
      buttons.forEach(b => b.disabled = false);
      const blob = new Blob(chunks, {type:mimeType});
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `echo-${kind}-source.${mimeType.includes('mp4') ? 'mp4' : 'webm'}`;
      link.click();
      status.textContent = `Saved ${kind} · ${((performance.now()-started)/1000).toFixed(1)}s · ${(blob.size/1048576).toFixed(1)} MB`;
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    };
    recorder.start(1000);
    setTimeout(() => { if(recorder.state === 'recording') recorder.stop(); },12000);
  } catch(error) {
    stream?.getTracks().forEach(t => t.stop());
    buttons.forEach(b => b.disabled = false);
    status.textContent = String(error);
  }
}
