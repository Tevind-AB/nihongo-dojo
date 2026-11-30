import { initBackgrounds, nextBackground } from '../backgrounds.js';
import { h, mount, toast } from '../dom.js';
import { store } from '../../engine/progress.js';
import { offlineStatus, onOfflineChange } from '../../engine/offline.js';
import { TEMPOS, SAMPLE_TEXT, speak, speechEngine, serverVoices, hasBrowserVoice, onSpeechChange, lastSpeech, isOffline } from '../../engine/speech.js';
import { status as syncStatus, onSyncChange, syncNow } from '../../engine/sync.js';

export function settingsScreen(el, app) {
  const p = store.state.prefs;
  const wrap = h('div');

  const set = (key, value) => {
    p[key] = value;
    store.save();
    render();
  };

  function chips(options, current, onPick) {
    return h(
      'div',
      { class: 'chips' },
      options.map((o) =>
        h('button', { class: `chip ${o.value === current ? 'active' : ''}`, disabled: o.disabled ?? false, onclick: () => onPick(o.value) }, o.label, o.hint ? h('span', { class: 'chip-hint' }, o.hint) : null),
      ),
    );
  }

  function render() {
    const voices = serverVoices();
    const engine = speechEngine();
    const voiceOptions = [
      ...(voices ? Object.entries(voices).map(([id, name]) => ({ value: id, label: name, hint: 'neural' })) : []),
      { value: 'browser', label: 'Webbläsarens röst', disabled: !hasBrowserVoice(), hint: hasBrowserVoice() ? '' : 'saknas' },
    ];
    const currentVoice = engine === 'browser' || !voices ? 'browser' : voices[p.voice] ? p.voice : Object.keys(voices)[0];

    const status = voices
      ? engine === 'server' && isOffline()
        ? '✅ Inspelad neural röst – fungerar offline. Slumpade tal och Vägvisarens banor läses av telefonens röst.'
        : engine === 'server'
        ? '✅ Neurala röster via serve.py (edge-tts). Ljudet sparas, så varje fras hämtas bara en gång.'
        : 'Neurala röster finns – välj Nanami eller Keita för bäst ljud.'
      : '⚠️ Ingen talserver hittades. Starta appen med  .venv/bin/python serve.py  för de bra rösterna.';

    mount(
      wrap,
      h(
        'div',
        { class: 'panel options' },
        h(
          'div',
          { class: 'option' },
          h('div', { class: 'option-head' }, h('span', { class: 'option-label' }, '🔊 Röst')),
          chips(voiceOptions, currentVoice, (v) => {
            if (v === 'browser') set('tts', 'browser');
            else {
              p.tts = 'server';
              set('voice', v);
            }
            speak(SAMPLE_TEXT);
          }),
          h('p', { class: 'muted small' }, status),
          offlineStatus.active
            ? h('p', { class: 'muted small' }, offlineStatus.finished ? '📥 Allt är nedladdat – appen fungerar utan nät.' : `📥 Laddar ner för offline: ${offlineStatus.done} / ${offlineStatus.total} filer …`)
            : null,
          lastSpeech
            ? h(
                'p',
                { class: 'muted small' },
                'Senast: ',
                lastSpeech.engine === 'server'
                  ? '✅ neural röst'
                  : lastSpeech.engine === 'blocked'
                    ? `🔇 inget ljud – ${lastSpeech.reason} (tryck på 🔊)`
                    : `🤖 webbläsarens röst – ${lastSpeech.reason}`,
              )
            : null,
        ),
        h(
          'div',
          { class: 'option' },
          h('div', { class: 'option-head' }, h('span', { class: 'option-label' }, '🐢 Tempo')),
          chips(TEMPOS, p.rate ?? '+0%', (v) => {
            set('rate', v);
            speak(SAMPLE_TEXT);
          }),
        ),
        h(
          'div',
          { class: 'actions left' },
          h('button', { class: 'btn primary', onclick: () => (engine ? speak(SAMPLE_TEXT) : toast('Ingen röst tillgänglig.', { icon: '⚠️' })) }, '▶ Provlyssna'),
          h('span', { class: 'muted', lang: 'ja' }, SAMPLE_TEXT),
        ),
        h(
          'label',
          { class: 'option toggle-row' },
          h('input', {
            type: 'checkbox',
            checked: !!p.sound,
            onchange: (e) => {
              p.sound = e.target.checked;
              store.save();
              app.refreshHeader();
            },
          }),
          h('span', { class: 'switch' }),
          h('span', null, 'Ljudeffekter (pling vid rätt/fel)'),
        ),
        h(
          'label',
          { class: 'option toggle-row' },
          h('input', {
            type: 'checkbox',
            checked: p.backgrounds !== false,
            onchange: (e) => {
              p.backgrounds = e.target.checked;
              store.save();
              initBackgrounds();
            },
          }),
          h('span', { class: 'switch' }),
          h('span', null, '🌸 Bakgrundsbilder från Japan (byts mjukt)'),
          h('button', { class: 'btn small-btn', type: 'button', onclick: (e) => (e.preventDefault(), nextBackground()) }, 'Nästa bild →'),
        ),
        h(
          'label',
          { class: 'option toggle-row' },
          h('input', {
            type: 'checkbox',
            checked: p.bgZoom !== false,
            onchange: (e) => {
              p.bgZoom = e.target.checked;
              store.save();
              initBackgrounds();
            },
          }),
          h('span', { class: 'switch' }),
          h('span', null, '🔍 Långsam zoom i bakgrunden (stäng av om den hackar)'),
        ),
      ),
    );
  }

  const account = h('div');
  fetch('/api/me', { cache: 'no-store' })
    .then((r) => r.json())
    .then((me) => {
      if (!me.auth) {
        mount(account, h('p', { class: 'muted small' }, '🔓 Inloggning är avstängd (inga användare). Skapa en med  .venv/bin/python serve.py adduser NAMN  innan appen läggs ut på internet.'));
        return;
      }
      mount(
        account,
        h(
          'form',
          { method: 'post', action: '/logout', class: 'account-row' },
          h('span', null, '👤 Inloggad som ', h('b', null, me.user ?? '?')),
          h('button', { class: 'btn', type: 'submit' }, 'Logga ut'),
        ),
        syncRow,
      );
      renderSync();
    })
    .catch(() => {});

  const syncRow = h('div', { class: 'account-row sync-row' });
  function renderSync() {
    const phases = {
      off: '☁️ Synk startar…',
      syncing: '🔄 Synkar…',
      ok: `☁️ Synkad ${syncStatus.lastSync ? new Date(syncStatus.lastSync).toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit' }) : ''} – samma progress på alla enheter där du loggar in`,
      offline: '📴 Offline – sparas lokalt och synkas när nätet är tillbaka',
      error: '⚠️ Kunde inte synka – försök igen',
    };
    mount(syncRow, h('span', { class: 'muted small' }, phases[syncStatus.phase] ?? ''), h('button', { class: 'btn', onclick: () => syncNow() }, 'Synka nu'));
  }
  const unsubSync = onSyncChange(renderSync);

  render();
  mount(el, h('a', { href: '#/', class: 'back' }, '← Hem'), h('h1', null, 'Inställningar'), wrap, h('h2', { class: 'section-title' }, 'Konto'), h('div', { class: 'panel' }, account));
  const unsubSpeech = onSpeechChange(render);
  const unsubOffline = onOfflineChange(render);
  return () => {
    unsubSpeech();
    unsubOffline();
    unsubSync();
  };
}
