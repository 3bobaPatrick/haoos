/* =========================================================
НАСТРОЙКИ ПОТОКА
========================================================= */
let flowSettings = {
  speed: parseFloat(localStorage.getItem('gb_flow_speed') || '1'),
  width: parseFloat(localStorage.getItem('gb_flow_width') || '2.5'),
  opacity: parseFloat(localStorage.getItem('gb_flow_opacity') || '0.9')
};
function applyFlowSettings(){
  let styleEl = document.getElementById('flow-dynamic-style');
  if(!styleEl){ styleEl = document.createElement('style'); styleEl.id = 'flow-dynamic-style'; document.head.appendChild(styleEl); }
  const duration = (1 / flowSettings.speed).toFixed(2);
  styleEl.textContent = `.wire-flow { stroke-dasharray: 8 14; animation: flowDash ${duration}s linear infinite; pointer-events: none; }`;
}
applyFlowSettings();
function bindFlowSetting(inputId, valId, key, parser){
  const input = $('#'+inputId), val = $('#'+valId);
  if(!input || !val) return;
  input.value = flowSettings[key];
  val.textContent = flowSettings[key].toFixed(1);
  input.addEventListener('input', ()=>{
    flowSettings[key] = parser(input.value);
    val.textContent = flowSettings[key].toFixed(1);
    localStorage.setItem('gb_flow_'+key, flowSettings[key]);
    applyFlowSettings();
    if(typeof flowPaths !== 'undefined'){
      flowPaths.forEach(flow => {
        flow.setAttribute('stroke-width', flowSettings.width);
        flow.setAttribute('opacity', flowSettings.opacity);
      });
    }
  });
}
bindFlowSetting('flow-speed','flow-speed-val','speed',parseFloat);
bindFlowSetting('flow-width','flow-width-val','width',parseFloat);
bindFlowSetting('flow-opacity','flow-opacity-val','opacity',parseFloat);

/* =========================================================
ЗВУКИ
========================================================= */
let soundEnabled = localStorage.getItem('gb_sound') !== '0';
let audioCtx = null;
function getAudioCtx(){ if(!audioCtx){ try{ audioCtx = new (window.AudioContext || window.webkitAudioContext)(); }catch(e){} } return audioCtx; }
function playSound(type){
  if(!soundEnabled) return;
  const ctx = getAudioCtx(); if(!ctx) return;
  const osc = ctx.createOscillator(); const gain = ctx.createGain();
  osc.connect(gain); gain.connect(ctx.destination);
  const presets = { switch_off:{freq:220,duration:0.15,type:'square'}, switch_on:{freq:440,duration:0.1,type:'sine'}, fault:{freq:150,duration:0.3,type:'sawtooth'}, ground:{freq:330,duration:0.2,type:'triangle'}, delete:{freq:180,duration:0.1,type:'square'}, save:{freq:660,duration:0.08,type:'sine'}, alert:{freq:880,duration:0.2,type:'square'}, work:{freq:500,duration:0.25,type:'triangle'} };
  const p = presets[type] || presets.alert;
  osc.type = p.type; osc.frequency.value = p.freq;
  gain.gain.setValueAtTime(0.15, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + p.duration);
  osc.start(); osc.stop(ctx.currentTime + p.duration);
}
function updateSoundState(){
  const st = $('#sound-state');
  const btn = $('#btn-sound');
  if(st) st.textContent = soundEnabled ? 'ВКЛ' : 'ВЫКЛ';
  if(btn) btn.classList.toggle('primary', soundEnabled);
}
if($('#btn-sound')) $('#btn-sound').addEventListener('click', ()=>{
  soundEnabled = !soundEnabled;
  localStorage.setItem('gb_sound', soundEnabled ? '1' : '0');
  updateSoundState();
  toast('Звуки: ' + (soundEnabled ? 'ВКЛ' : 'ВЫКЛ'));
  closeDropdown();
});
updateSoundState();
