// The address of the Google Apps Script that saves to the Sheet.
// While it is empty, nothing can be sent and the page says so.
const ENDPOINT = 'https://script.google.com/macros/s/AKfycbyev0zZCbrHFZn-IeINSAEUnbKlHndxdbmG7Ysy_N12CmmpIZYP7WsNetqmV_XcvT-U/exec';

const WORDS = {
  bug: {
    title: 'What went wrong?',
    details: 'What were you doing when it happened?',
    send: 'Send bug report',
    done: 'Bug report sent',
  },
  feature: {
    title: 'What would you like the app to do?',
    details: 'How would you use it?',
    send: 'Send feature request',
    done: 'Feature request sent',
  },
};

// Links that carry a playlist login: M3U and Xtream addresses, and any link with a user name in it.
const PLAYLIST_LINK = /\b(?:https?|rtsp|rtmp):\/\/(?:\S*(?:\.m3u8?|get\.php|player_api\.php|xmltv\.php|username=|password=)\S*|[^\s\/@]+@\S+|\S+?\/(?:live|movie|series)\/[^\s\/]+\/[^\s\/]+\/\S+)/gi;

const $ = id => document.getElementById(id);
const form = $('form');
const kind = () => form.elements.kind.value;

function showWords() {
  const words = WORDS[kind()];
  $('title-label').textContent = words.title;
  $('details-label').textContent = words.details;
  $('send').textContent = words.send;
}

function setError(id, text) {
  const line = $(id + '-error');
  line.textContent = text;
  line.hidden = !text;
  if ($(id)?.matches('input,select,textarea')) $(id).setAttribute('aria-invalid', String(Boolean(text)));
}

function hasLink(id) {
  return $(id).value.search(PLAYLIST_LINK) !== -1;
}

function check() {
  const link = 'This has a playlist link in it, which can contain your login. Remove it before sending.';
  setError('title', !$('title').value.trim() ? 'Write a few words about it.' : hasLink('title') ? link : '');
  setError('details', !$('details').value.trim() ? 'Add a little more detail.' : hasLink('details') ? link : '');
  setError('device', $('device').value ? '' : 'Choose the device you use the app on.');
  setError('email', $('email').validity.valid ? '' : 'Check the email address, or leave it empty.');
  $('details-hint').hidden = hasLink('details');
  $('strip').hidden = !hasLink('title') && !hasLink('details');
  return form.querySelector('[aria-invalid=true]');
}

async function send() {
  if (!ENDPOINT) throw new Error('not connected');
  const body = JSON.stringify(Object.fromEntries(new FormData(form)));
  // Sent as plain text because Apps Script can't answer the check browsers make before sending JSON.
  const reply = await fetch(ENDPOINT, { method: 'POST', body, signal: AbortSignal.timeout(30000) });
  const result = await reply.json();
  if (!result.ok) throw new Error(result.error || 'refused');
}

form.addEventListener('change', event => {
  if (event.target.name === 'kind') showWords();
});

form.addEventListener('input', event => {
  if (event.target.getAttribute('aria-invalid') === 'true') check();
});

$('strip').addEventListener('click', () => {
  for (const id of ['title', 'details']) $(id).value = $(id).value.replace(PLAYLIST_LINK, '').trim();
  check();
  $('details').focus();
});

form.addEventListener('submit', async event => {
  event.preventDefault();
  setError('send', '');
  const wrong = check();
  if (wrong) return wrong.focus();

  $('send').disabled = true;
  $('send').textContent = 'Sending…';
  try {
    await send();
    $('done-title').textContent = WORDS[kind()].done;
    $('done-text').textContent = $('email').value
      ? 'Thank you. If there is a question about it, you will get an email.'
      : 'Thank you for helping make IPTV Hero better.';
    form.hidden = true;
    $('done').hidden = false;
    $('done').focus();
  } catch (error) {
    setError('send', !ENDPOINT
      ? 'This page is a preview and can\'t send anything yet.'
      : error.message === 'busy'
        ? 'Too many messages arrived today. Your text is still here, so please try again tomorrow.'
        : 'It wasn\'t sent. Your text is still here, so check your connection and try again.');
  } finally {
    $('send').disabled = false;
    showWords();
  }
});

$('again').addEventListener('click', () => {
  for (const id of ['title', 'details']) $(id).value = '';
  $('done').hidden = true;
  form.hidden = false;
  $('title').focus();
});

// The apps can open this page with the answers they already know:
// feedback.html?kind=feature&device=android-tv&version=0.1
const known = new URLSearchParams(location.search);
if (WORDS[known.get('kind')]) form.elements.kind.value = known.get('kind');
if (known.get('device')) $('device').value = known.get('device');
if ($('device').selectedIndex === -1) $('device').value = '';
$('version').value = (known.get('version') || '').slice(0, 40);
showWords();
