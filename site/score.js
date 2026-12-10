// Live remaining-life scoring. /api/ml/* is rewritten by vercel.json to the RelayOps ML API (same origin, so no CORS).
(() => {
  const $ = (id) => document.getElementById(id);
  const card = document.querySelector('.result');
  const btn = $('score-btn');
  let engines = [];
  let current = 0;

  const levelText = { none: 'None', watch: 'Watch', critical: 'Critical' };
  const levelChip = { none: 'chip--ok', watch: 'chip--warn', critical: 'chip--crit' };

  // y: health 100 at the top, 0 at the foot of a 160-unit box
  function trace(values) {
    const n = values.length - 1;
    return 'M' + values.map((v, i) => `${((i / n) * 600).toFixed(1)},${(160 - v * 1.6).toFixed(1)}`).join('L');
  }

  function show(e, r, status) {
    $('r-trace').setAttribute('d', trace([...e.health.slice(0, -1), r.health_index]));
    $('r-asset').textContent = `FD001 engine ${e.unit}`;
    $('r-meta').textContent = `model ${r.model_version}`;
    $('r-rul').textContent = Math.round(r.predicted_rul);
    $('r-true').textContent = e.true_rul;
    $('r-health').textContent = r.health_index.toFixed(1);
    const chip = $('r-alert');
    chip.className = 'chip ' + levelChip[r.alert_level];
    chip.textContent = levelText[r.alert_level];
    $('r-bar').style.setProperty('--v', (r.health_index / 100).toFixed(3));
    card.dataset.level = r.alert_level;
    $('r-status').textContent = status;
  }

  async function score() {
    const e = engines[current];
    btn.disabled = true;
    card.classList.add('is-busy');
    $('r-status').textContent = 'Sending 30 cycles to the API…';
    try {
      const res = await fetch('/api/ml/score', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(e.request),
      });
      const r = await res.json().catch(() => ({}));
      if (!res.ok) {
        const detail = typeof r.detail === 'string' ? r.detail : `HTTP ${res.status}`;
        show(e, e.expected, `The API refused the request (${detail}). Showing the pre-scored result for the same input.`);
        return;
      }
      const t = new Date(r.scored_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      show(e, r, `Scored live by the API at ${t}. Earlier points were scored by the same model.`);
    } catch {
      show(e, e.expected, 'The API could not be reached. Showing the pre-scored result for the same input.');
    } finally {
      btn.disabled = false;
      card.classList.remove('is-busy');
    }
  }

  fetch('engines.json').then((r) => r.json()).then((data) => {
    engines = data;
    show(engines[0], engines[0].expected, 'Pre-scored result. Press Score this engine to run it live.');
    document.querySelectorAll('input[name="engine"]').forEach((input) => input.addEventListener('change', () => {
      current = Number(input.value);
      show(engines[current], engines[current].expected, 'Pre-scored result. Press Score this engine to run it live.');
    }));
    btn.addEventListener('click', score);
    btn.disabled = false;
  }).catch(() => {
    $('r-status').textContent = 'The engine data did not load. Reload the page to try again.';
  });
})();
