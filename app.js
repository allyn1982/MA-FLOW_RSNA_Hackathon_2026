const sites = [
  { name: 'Site 1', window: [620, 690] },
  { name: 'Site 2', window: [630, 710] },
  { name: 'Site 3', window: [620, 705] },
  { name: 'Site 4', window: [640, 700] },
  { name: 'Site 5', window: [660, 720] },
];
const cases = [
  { id: 'RSNA-103', site: 'Site 1', imaging: 'Elevated', clinical: 'Elevated' },
  { id: 'RSNA-101', site: 'Site 2', imaging: 'Typical', clinical: 'Elevated' },
  { id: 'RSNA-102', site: 'Site 3', imaging: 'Typical', clinical: 'Typical' },
  { id: 'RSNA-104', site: 'Site 4', imaging: 'Elevated', clinical: 'Typical' },
  { id: 'RSNA-105', site: 'Site 5', imaging: 'Typical', clinical: 'Typical' },
].sort(rankRisk);

function rankRisk(a, b) {
  return Number(b.imaging === 'Elevated') - Number(a.imaging === 'Elevated')
    || Number(b.clinical === 'Elevated') - Number(a.clinical === 'Elevated');
}
const readers = [
  ['A', 'Site 1', 16, [710, 720]],
  ['B', 'Site 2', 8, [635, 685]],
  ['E', 'Site 2', 11, [650, 715]],
  ['C', 'Site 3', 14, [635, 690]],
  ['F', 'Site 3', 12, [665, 720]],
  ['G', 'Site 3', 6, [630, 690]],
  ['D', 'Site 4', 20, [620, 690], false],
  ['H', 'Site 4', 17, [690, 710]],
  ['I', 'Site 4', 9, [610, 625]],
  ['J', 'Site 4', 8, [705, 720]],
  ['K', 'Site 5', 21, [660, 720]],
  ['L', 'Site 5', 13, [640, 720]],
  ['M', 'Site 5', 10, [650, 720]],
  ['N', 'Site 5', 7, [645, 720]],
  ['O', 'Site 5', 5, [640, 715]],
].map(([id, site, years, window, qualified = true]) => ({ id, site, years, window, qualified }));
const calendarWindow = [600, 720];
const duration = 30;
const assessments = { additional: 'BI-RADS 0 · Additional imaging', routine: 'Routine pathway' };
const get = id => document.getElementById(id);
const time = n => [Math.floor(n / 60), n % 60].map(v => String(v).padStart(2, '0')).join(':');
const interval = (start, end) => time(start) + '–' + time(end);
let selected, records, reservations, activity;

function free(window, bookings) {
  return bookings.reduce((windows, [start, end]) => windows.flatMap(([left, right]) => {
    if (end <= left || start >= right) return [[left, right]];
    return [[left, start], [end, right]].filter(([a, b]) => a < b);
  }), [window]);
}

function readerWindows(reader, bookings = reservations) {
  return free(reader.window, bookings.filter(r => r.reader.id === reader.id)
    .map(r => [r.start, r.start + duration]));
}

function candidates(record, site, {
  bookings = reservations, ready = site.window[0], localOnly = false,
} = {}) {
  const capacity = free(site.window, bookings.filter(r => r.site === site.name)
    .map(r => [r.start, r.start + duration]));
  return readers.filter(r => r.qualified && !record.declined.includes(r.id)
    && (!localOnly || r.site === site.name)).flatMap(reader => {
    const windows = readerWindows(reader, bookings);
    const starts = capacity.flatMap(([a, b]) => windows.flatMap(([c, d]) => {
      const start = Math.max(a, c, ready);
      return start + duration <= Math.min(b, d) ? [start] : [];
    }));
    return starts.length ? [{ reader, start: Math.min(...starts) }] : [];
  }).sort((a, b) => a.start - b.start || b.reader.years - a.reader.years || a.reader.id.localeCompare(b.reader.id));
}

function log(message) {
  activity.unshift(message);
  get('announcement').textContent = message;
}

function reset() {
  selected = cases[0].id;
  records = Object.fromEntries(cases.map(c => [c.id, { declined: [] }]));
  reservations = [];
  activity = ['Screening agent ordered the queue by imaging risk, then clinical risk.'];
  get('announcement').textContent = '';
  render();
}

function render() {
  const record = records[selected];
  const site = sites.find(item => item.name === cases.find(c => c.id === selected).site);
  const values = Object.values(records);
  get('stats').innerHTML = [
    [values.filter(r => !r.assessment).length, 'Awaiting screening review'],
    [values.filter(r => r.assessment === 'additional' && !r.booking).length, 'Awaiting reader'],
    [reservations.length, 'Same-day assignments'],
  ].map(([n, label]) => '<div class="stat"><b>' + n + '</b><span>' + label + '</span></div>').join('');
  get('queue').innerHTML = cases.map(c => {
    const r = records[c.id];
    const flag = value => '<span class="tag ' + (value === 'Elevated' ? 'elevated' : '') + '">' + value + '</span>';
    return '<tr><td><button data-case="' + c.id + '" aria-pressed="' + (c.id === selected) + '">' + c.id
      + '</button><br><span class="muted">' + c.site + '</span></td><td>' + flag(c.imaging)
      + '</td><td>' + flag(c.clinical) + '</td><td>' + (r.booking ? 'Assigned' : assessments[r.assessment] || 'Pending review') + '</td></tr>';
  }).join('');
  get('review').innerHTML = '<div class="panel"><strong>Screening assessment · ' + selected + '</strong>'
    + (record.assessment ? '<p>' + assessments[record.assessment] + '</p>'
      : '<div class="controls"><select id="assessment" aria-label="Simulated radiologist assessment"><option value="">Select assessment</option>'
        + Object.entries(assessments).map(([key, label]) => '<option value="' + key + '">' + label + '</option>').join('')
        + '</select><button class="primary" id="record">Record decision</button></div>') + '</div>';

  const options = record.assessment === 'additional' && !record.booking ? candidates(record, site) : [];
  let routing = '<p>Waiting for a radiologist to record the screening assessment.</p>';
  if (record.assessment === 'routine') routing = '<p>Continue the routine screening pathway.</p>';
  if (record.assessment === 'additional') {
    routing = '<p>' + site.name + ' · ' + interval(...site.window) + ' · 30-minute diagnostic slot</p>';
    if (record.booking) {
      const { reader, start } = record.booking;
      routing += '<div class="panel"><strong>Assignment confirmed</strong><p>Reader ' + reader.id + ' · ' + reader.site
        + ' · ' + interval(start, start + duration) + '. Patient stays at ' + site.name + '.</p></div>';
    } else if (options.length) {
      const { reader } = options[0];
      routing += options.map(({ reader: item, start }, i) => '<div class="candidate"><div><strong>Reader ' + item.id
        + ' · ' + item.site + (i === 0 ? ' · First match' : '') + '</strong><span>'
        + interval(start, start + duration) + ' · ' + item.years + ' years’ experience</span></div></div>').join('')
        + '<div class="controls"><button class="primary" id="accept">Reader ' + reader.id
        + ' accepts</button><button id="decline">Reader ' + reader.id + ' declines</button></div>';
    } else routing += '<div class="panel"><strong>No reader available</strong><p>Request remains open for diagnostic scheduling.</p></div>';
  }
  get('routing').innerHTML = routing;
  get('calendars').innerHTML = sites.map(site => {
    const roster = readers.filter(reader => reader.site === site.name);
    const freeMinutes = roster.flatMap(reader => readerWindows(reader)).reduce((sum, [start, end]) => sum + end - start, 0);
    const totalMinutes = roster.length * (calendarWindow[1] - calendarWindow[0]);
    const busy = Math.round(100 * (1 - freeMinutes / totalMinutes));
    const workload = busy >= 70 ? 'Busy' : busy >= 50 ? 'Moderate' : 'Lighter';
    return '<details class="site-group"><summary><strong>' + site.name + '</strong><span>' + roster.length
      + ' ' + (roster.length === 1 ? 'radiologist' : 'radiologists') + ' · ' + workload + ' · ' + busy
      + '% booked</span></summary><meter min="0" max="100" value="' + busy + '" aria-label="' + site.name
      + ' booked calendar time"></meter>' + roster.map(reader => {
      const windows = readerWindows(reader).map(window => interval(...window)).join(', ');
      return '<div class="site"><span>Reader ' + reader.id + '</span><span class="muted">'
        + (windows || 'Booked') + (reader.qualified ? '' : ' · Ineligible for routing') + '</span></div>';
    }).join('') + '</details>';
  }).join('');
  get('activity').replaceChildren(...activity.map(message => {
    const li = document.createElement('li');
    li.textContent = message;
    return li;
  }));
}

get('queue').addEventListener('click', event => {
  const button = event.target.closest('[data-case]');
  if (!button) return;
  selected = button.dataset.case;
  render();
  document.querySelector('[aria-pressed="true"]').focus();
});
get('review').addEventListener('click', event => {
  if (event.target.id !== 'record') return;
  const value = get('assessment').value;
  if (!value) {
    get('assessment').focus();
    return;
  }
  records[selected].assessment = value;
  log(selected + ' · Screening radiologist recorded ' + assessments[value] + '.');
  render();
  (get('accept') || document.querySelector('[aria-pressed="true"]')).focus();
});
get('routing').addEventListener('click', event => {
  if (!['accept', 'decline'].includes(event.target.id)) return;
  const record = records[selected];
  const site = sites.find(item => item.name === cases.find(c => c.id === selected).site);
  const [match] = candidates(record, site);
  if (!match || record.booking || record.assessment !== 'additional') return;
  if (event.target.id === 'accept') {
    record.booking = match;
    reservations.push({ ...match, site: site.name });
    log(selected + ' · Reader ' + match.reader.id + ' confirmed ' + interval(match.start, match.start + duration) + '.');
  } else {
    record.declined.push(match.reader.id);
    log(selected + ' · Reader ' + match.reader.id + ' declined.');
  }
  render();
  (get('accept') || document.querySelector('[aria-pressed="true"]')).focus();
});
// All screenings are ready when the shared review queue opens at 10:20.
const impactCohort = [
  ['Site 2', 608, 'Typical', 'Elevated'],
  ['Site 5', 609, 'Typical', 'Typical'],
  ['Site 1', 610, 'Elevated', 'Elevated'],
  ['Site 4', 611, 'Elevated', 'Typical'],
  ['Site 3', 612, 'Typical', 'Typical'],
  ['Site 2', 613, 'Elevated', 'Typical'],
  ['Site 5', 614, 'Elevated', 'Elevated'],
  ['Site 1', 615, 'Typical', 'Elevated'],
].map(([site, screeningEnd, imaging, clinical], index) => ({ id: index + 1, site, screeningEnd, imaging, clinical }));

function simulateImpact(cohort, localOnly) {
  const bookings = [];
  const queue = localOnly ? cohort : [...cohort].sort(rankRisk);
  return queue.map((patient, index) => {
    const site = sites.find(item => item.name === patient.site);
    const reviewed = 620 + (index + 1) * 5;
    const [match] = candidates({ declined: [] }, site, { bookings, ready: reviewed, localOnly });
    if (match) bookings.push({ ...match, site: site.name });
    return { ...patient, reviewed, start: match?.start ?? null };
  });
}

const impactDays = 365;

function simulateYear() {
  // Fixed seed makes the paired comparison repeatable across dashboard loads.
  let seed = 20261201;
  const draw = max => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor(seed / 4294967296 * max);
  };
  return Array.from({ length: impactDays }, (_, day) => {
    const volume = 5 + draw(7);
    const cohort = Array.from({ length: volume }, () => ({
      ...impactCohort[draw(impactCohort.length)],
      screeningEnd: 600 + draw(20),
    })).sort((a, b) => a.screeningEnd - b.screeningEnd)
      .map((patient, index) => ({ ...patient, id: day * 100 + index }));
    return { baseline: simulateImpact(cohort, true), assisted: simulateImpact(cohort, false) };
  });
}

function renderImpact() {
  const days = simulateYear();
  const baseline = days.flatMap(day => day.baseline);
  const assisted = days.flatMap(day => day.assisted);
  const completed = outcomes => outcomes.filter(patient => patient.start !== null);
  const count = baseline.length;
  const baseCount = completed(baseline).length;
  const assistedCount = completed(assisted).length;
  const assistedIds = new Set(completed(assisted).map(patient => patient.id));
  const shared = completed(baseline).filter(patient => assistedIds.has(patient.id));
  const sharedIds = new Set(shared.map(patient => patient.id));
  const average = n => (n / impactDays).toFixed(2);
  const meanWait = outcomes => shared.length
    ? outcomes.filter(patient => sharedIds.has(patient.id))
      .reduce((sum, patient) => sum + patient.start - patient.screeningEnd, 0) / shared.length
    : null;
  const wait = outcomes => shared.length ? meanWait(outcomes).toFixed(1) + ' min' : '—';
  const rate = n => average(n) + ' per day · ' + (100 * n / count).toFixed(1) + '%';
  const total = n => n.toLocaleString('en-US');

  get('impact-cohort').textContent = total(count) + ' synthetic BI-RADS 0 cases requiring additional imaging over '
    + impactDays + ' clinic days across five sites.';
  const waitIncrease = meanWait(assisted) - meanWait(baseline);
  get('impact-takeaway').textContent = 'Compared with local-only same-day care, MA-FLOW avoided '
    + total(assistedCount - baseCount) + ' modeled return visits over the year, while patients who received '
    + 'same-day care in both workflows waited about ' + Math.round(waitIncrease) + ' minutes longer on average.';
  get('impact-avoided').textContent = average(assistedCount - baseCount);
  get('impact-total').textContent = total(assistedCount - baseCount) + ' fewer than local-only over ' + impactDays + ' days · ' + total(assistedCount) + ' fewer than no same-day care';
  get('impact-metrics').innerHTML = [
    ['Same-day workups', rate(0), rate(baseCount), rate(assistedCount), assistedCount > baseCount],
    ['Same-day workups · total', total(0), total(baseCount), total(assistedCount), assistedCount > baseCount],
    ['Modeled return visits · per day', average(count), average(count - baseCount), average(count - assistedCount), assistedCount > baseCount],
    ['Modeled return visits · total', total(count), total(count - baseCount), total(count - assistedCount), assistedCount > baseCount],
    ['Average in-clinic wait · ' + total(shared.length) + ' same-day cases in both scheduling workflows', '—', wait(baseline), wait(assisted)],
  ].map(([metric, noSameDay, base, active, leads]) => '<tr><th scope="row">' + metric + '</th><td>' + noSameDay + '</td><td>' + base + '</td><td>' + active
    + (leads ? ' <span class="impact-star" role="img" aria-label="Best simulated result">★</span>' : '')
    + '</td></tr>').join('');

  get('impact-cases').innerHTML = days.map(({ baseline: local, assisted: network }, index) => {
    const localCount = completed(local).length;
    const networkCount = completed(network).length;
    return '<tr' + (index >= 10 ? ' hidden' : '') + '><th scope="row">Day ' + (index + 1) + '</th><td>0 / ' + local.length + '</td><td>' + localCount + ' / ' + local.length
      + '</td><td>' + networkCount + ' / ' + network.length + '</td><td>' + (networkCount - localCount) + '</td></tr>';
  }).join('');
}

const resultsToggle = get('impact-results-toggle');
resultsToggle.addEventListener('click', () => {
  const expanded = resultsToggle.getAttribute('aria-expanded') === 'true';
  Array.from(get('impact-cases').rows).slice(10).forEach(row => { row.hidden = expanded; });
  resultsToggle.setAttribute('aria-expanded', String(!expanded));
  resultsToggle.textContent = expanded ? 'Show all ' + impactDays + ' days' : 'Show first 10 days';
});

get('reset').addEventListener('click', reset);
reset();
renderImpact();
