// Телевізор/саундбар, який HA бачить двічі: Chromecast («off» = нічого не транслюється) і Android TV Remote (справжнє «увімкнено»).
import { domainOf } from './model.js';

// Ці моделі ігнорують усі команди вимкнення (POWER, SLEEP…): відео можна зупинити, а засинають вони самі.
const NO_POWER = new Set(['JBL LINK BAR']);
const APPS = {
  'com.google.android.tvlauncher': 'Головний екран', 'com.google.android.backdrop': 'Заставка',
  'com.google.android.katniss': 'Голосовий помічник', 'com.google.android.youtube.tv': 'YouTube',
};
export const appName = (id) => APPS[id] || id || '';

const live = (st) => !!st && !['off', 'unavailable', 'unknown'].includes(st.state);

/** null, якщо це не такий пристрій; інакше { remote, cast, on, playing, text }. */
export function tvInfo(device, ha) {
  const ents = device?.entities || [];
  const remote = ents.find((e) => domainOf(e) === 'remote' && ha.states[e]);
  if (!remote) return null;
  const reg = ha.entities.find((x) => x.entity_id === remote);
  if (!NO_POWER.has(ha.devices.find((d) => d.id === reg?.device_id)?.model)) return null;
  const cast = ents.find((e) => domainOf(e) === 'media_player' && ha.entities.find((x) => x.entity_id === e)?.platform === 'cast');
  const r = ha.states[remote], c = ha.states[cast];
  const casting = live(c);
  const on = r.state === 'on' || casting;
  const gone = r.state === 'unavailable' && !casting;
  const text = gone ? '' : c?.state === 'playing' ? 'Грає' : c?.state === 'paused' ? 'Пауза' : !on ? 'Вимкнено'
    : appName(r.attributes.current_activity) || 'Увімкнено';
  return { remote, cast, on, casting, text };
}

/** Зупинити: закрити трансляцію і повернути на головний екран. */
export async function tvStop(tv, callService) {
  if (tv.cast && tv.casting) await callService('media_player', 'turn_off', {}, { entity_id: tv.cast });
  await callService('remote', 'send_command', { command: 'HOME' }, { entity_id: tv.remote });
}
export const tvStart = (tv, callService) => tv.cast
  ? callService('media_player', 'turn_on', {}, { entity_id: tv.cast })
  : callService('remote', 'turn_on', {}, { entity_id: tv.remote });
