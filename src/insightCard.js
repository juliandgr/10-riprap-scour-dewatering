/**
 * Live Bottom-Left Field Insight / Phenomenon Card.
 * Synchronizes automatically with the simulation's live status, telemetry metrics,
 * and engineering advisory so viewers can immediately interpret what is happening.
 */
const PHENOMENA = {'ok': 'Armored Bank Stable — Filter Bag Containing Dewatering Discharge', 'warn': 'Approaching Critical Velocity or Filter Bag Capacity', 'fail': 'Riprap Dislodgement / Sediment Turbidity Plume Release'};

export function initLiveInsightCard() {
  if (document.getElementById('live-insight-card')) return;

  const card = document.createElement('section');
  card.id = 'live-insight-card';
  card.className = 'live-insight-card';
  card.setAttribute('aria-label', 'Live engineering phenomenon readout');
  card.innerHTML = `
    <div class="live-insight-head">
      <div class="live-insight-title-wrap">
        <span class="live-insight-dot" aria-hidden="true"></span>
        <div>
          <div class="live-insight-kicker" id="insight-kicker">LIVE PHENOMENON</div>
          <div class="live-insight-title" id="insight-title"></div>
        </div>
      </div>
      <button type="button" class="live-insight-toggle" id="insight-toggle" title="Minimize/expand live insight">Hide</button>
    </div>
    <div class="live-insight-body" id="insight-body"></div>
    <div class="live-insight-chips" id="insight-chips"></div>
  `;
  document.body.appendChild(card);

  const elTitle = document.getElementById('insight-title');
  const elKicker = document.getElementById('insight-kicker');
  const elBody = document.getElementById('insight-body');
  const elChips = document.getElementById('insight-chips');
  const btnToggle = document.getElementById('insight-toggle');

  btnToggle.addEventListener('click', () => {
    const min = card.classList.toggle('is-minimized');
    btnToggle.textContent = min ? 'Show' : 'Hide';
  });

  let lastSig = '';
  function sync() {
    const pill = document.getElementById('status-pill');
    const stText = document.getElementById('status-text');
    const adv = document.getElementById('panel-advisory');
    const metrics = Array.from(document.querySelectorAll('.telemetry-strip .metric'));

    const isFail = pill?.classList.contains('is-danger');
    const isWarn = !isFail && pill?.classList.contains('is-caution');
    const mode = isFail ? 'fail' : isWarn ? 'warn' : 'ok';

    const statusLabel = stText?.textContent?.trim() || '';
    const title = PHENOMENA[mode] || statusLabel;
    const body = adv?.textContent?.trim() || '';
    const chipPairs = metrics.map((m) => {
      const lbl = m.querySelector('.lbl-full')?.textContent?.trim() || m.querySelector('.metric-label')?.textContent?.trim() || '';
      const val = m.querySelector('.metric-value')?.textContent?.trim() || '';
      return lbl && val ? `${lbl}: ${val}` : '';
    }).filter(Boolean);

    const sig = `${mode}|${statusLabel}|${body}|${chipPairs.join(',')}`;
    if (sig === lastSig) return;
    lastSig = sig;

    card.classList.toggle('is-warn', mode === 'warn');
    card.classList.toggle('is-fail', mode === 'fail');
    elKicker.textContent = mode === 'fail' ? 'ACTIVE FAILURE MODE' : mode === 'warn' ? 'MARGINAL CONDITION' : 'LIVE PHENOMENON';
    elTitle.textContent = title;
    elBody.textContent = body;

    elChips.textContent = '';
    for (const txt of chipPairs) {
      const sp = document.createElement('span');
      sp.className = 'live-insight-chip';
      sp.textContent = txt;
      elChips.appendChild(sp);
    }

    window.__liveInsight = { mode, statusLabel, title, body, chipPairs };
  }

  sync();
  setInterval(sync, 180);
}
