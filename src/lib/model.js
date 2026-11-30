// Модель «пристроїв» як у Homey: пристрій = набір сутностей HA, одна з них головна (для плитки).

const MAIN_PRIORITY = [
  'climate', 'alarm_control_panel', 'cover', 'light', 'fan', 'media_player', 'lock', 'switch',
  'water_heater', 'vacuum', 'humidifier', 'camera', 'sensor', 'binary_sensor', 'select', 'number',
];
const SENSOR_PRIORITY = ['temperature', 'power', 'humidity', 'carbon_dioxide', 'pressure', 'energy', 'battery', 'voltage'];

export const TOGGLE_DOMAINS = new Set(['light', 'switch', 'fan', 'input_boolean', 'automation', 'media_player', 'humidifier', 'climate', 'cover', 'lock', 'siren']);

export function domainOf(entityId) { return entityId.split('.')[0]; }

function entityScore(e, st) {
  const d = domainOf(e.entity_id);
  let s = MAIN_PRIORITY.indexOf(d);
  if (s < 0) s = 99;
  // датчик руху/дверей/протікання важливіший за його ж температуру чи освітленість (Fibaro Motion тощо)
  if (d === 'binary_sensor' && ['motion', 'occupancy', 'presence', 'door', 'window', 'opening', 'garage_door', 'moisture', 'smoke', 'gas'].includes(st?.attributes?.device_class)) {
    s = MAIN_PRIORITY.indexOf('sensor') - 0.5;
  }
  if (d === 'sensor') {
    const dc = st?.attributes?.device_class;
    const i = SENSOR_PRIORITY.indexOf(dc);
    s += (i < 0 ? 9 : i) / 10;
  }
  if (e.entity_category) s += 50;
  // без значення (unknown/unavailable) — не показувати на плитці, якщо є жива сутність
  if (!st || ['unknown', 'unavailable', ''].includes(st.state)) s += 30;
  return s;
}

/** Будує список пристроїв з реєстрів і станів. */
export function buildDevices(ha) {
  const byDevice = new Map();
  for (const e of ha.entities) {
    if (e.disabled_by || e.hidden_by) continue;
    if (!ha.states[e.entity_id]) continue;
    const key = e.device_id || 'entity:' + e.entity_id;
    if (!byDevice.has(key)) byDevice.set(key, []);
    byDevice.get(key).push(e);
  }
  const devById = Object.fromEntries(ha.devices.map((d) => [d.id, d]));
  const out = [];
  for (const [key, ents] of byDevice) {
    const dev = devById[key];
    if (dev?.entry_type === 'service') continue;
    ents.sort((a, b) => entityScore(a, ha.states[a.entity_id]) - entityScore(b, ha.states[b.entity_id]));
    const main = ents[0];
    const st = ha.states[main.entity_id];
    const area_id = dev?.area_id || main.area_id || ents.find((x) => x.area_id)?.area_id || null;
    out.push({
      id: key,
      device: dev || null,
      name: dev?.name_by_user || dev?.name || main.name || st?.attributes?.friendly_name || main.entity_id,
      area_id,
      main: main.entity_id,
      entities: ents.map((x) => x.entity_id),
      registry: ents,
    });
  }
  return splitMulti(attach(mergeTwins(mergeOrphans(out, ha), ha)), ha);
}

/** Багатоклавішні Zigbee-вимикачі (Aqara D1 тощо): кожна клавіша (light/switch) — окрема плитка зі своєю назвою й кімнатою.
 *  Датчики пристрою (потужність, енергія…) лишаються при першій клавіші. */
function splitMulti(list, ha) {
  const out = [];
  for (const d of list) {
    const z2m = (d.device?.identifiers || []).some((i) => String(i[1]).startsWith('zigbee2mqtt_'));
    const keys = d.registry.filter((r) => !r.entity_category && ['light', 'switch'].includes(domainOf(r.entity_id)));
    if (!z2m || keys.length < 2) { out.push(d); continue; }
    keys.forEach((k, i) => {
      const rest = i === 0 ? d.registry.filter((r) => !keys.includes(r)) : [];
      const st = ha.states[k.entity_id];
      out.push({
        ...d,
        id: d.id + ':' + k.entity_id,
        name: k.name || st?.attributes?.friendly_name || k.entity_id,
        area_id: k.area_id || d.area_id,
        main: k.entity_id,
        entities: [k.entity_id, ...rest.map((r) => r.entity_id)],
        registry: [k, ...rest],
      });
    });
  }
  return out;
}

/** Хелпери, які логічно належать пристрою (сутність → головна сутність пристрою-господаря). */
const ATTACH = { 'input_boolean.prana_ruchnyi': 'fan.prana_dytiacha' };
function attach(list) {
  for (const [eid, hostEid] of Object.entries(ATTACH)) {
    const i = list.findIndex((d) => d.id === 'entity:' + eid);
    const host = list.find((d) => d.entities.includes(hostEid));
    if (i < 0 || !host) continue;
    host.entities.push(eid); host.registry.push(...list[i].registry);
    list.splice(i, 1);
  }
  return list;
}

/** Один фізичний пристрій, який бачать кілька інтеграцій (Cast + Android TV Remote): однакова назва і кімната → один. */
function mergeTwins(list, ha) {
  const out = [];
  const byKey = new Map();
  for (const d of list) {
    if (!d.device || !d.area_id) { out.push(d); continue; }
    const key = d.area_id + '|' + (d.name || '').trim().toLowerCase();
    const host = byKey.get(key);
    if (!host) { byKey.set(key, d); out.push(d); continue; }
    host.entities.push(...d.entities);
    host.registry.push(...d.registry);
    host.registry.sort((a, b) => entityScore(a, ha.states[a.entity_id]) - entityScore(b, ha.states[b.entity_id]));
    host.main = host.registry[0].entity_id;
  }
  return out;
}

/** Сутності без пристрою (шаблони, хелпери) приєднуємо до пристрою з тим самим префіксом id:
 *  sensor.lichylnyk_potuzhnist → пристрій, де є sensor.lichylnyk_potuzhnist_l1 тощо. */
// Самостійні «пристрої» — їх ніколи не приєднуємо до чужих пристроїв
const STANDALONE = new Set(['climate', 'light', 'switch', 'fan', 'cover', 'alarm_control_panel', 'media_player', 'lock', 'camera', 'binary_sensor', 'water_heater', 'vacuum']);

function mergeOrphans(list, ha) {
  // Ajax-пристрої не приймають чужих сутностей (їхні id збігаються з назвами кімнат)
  const real = list.filter((d) => d.device && !(d.device.manufacturer || '').toLowerCase().includes('ajax'));
  const token = (eid) => eid.split('.')[1].split('_')[0];
  const keep = [];
  for (const d of list) {
    if (d.device || d.entities.length !== 1 || STANDALONE.has(domainOf(d.main))) { keep.push(d); continue; }
    const t = token(d.main);
    const host = t.length >= 4 && real.find((r) => r.entities.filter((e) => token(e) === t).length >= 2);
    if (!host) { keep.push(d); continue; }
    host.entities.push(d.main);
    host.registry.push(...d.registry);
    const all = host.registry;
    all.sort((a, b) => entityScore(a, ha.states[a.entity_id]) - entityScore(b, ha.states[b.entity_id]));
    host.main = all[0].entity_id;
  }
  return keep;
}

/** Пристрій для довільної сутності (для «Вибраного» з окремих сутностей). */
export function deviceForEntity(devices, entityId) {
  const d = devices.find((x) => x.entities.includes(entityId));
  // плитка показує саме вибрану сутність; якщо вона «приєднана» (без власного пристрою) — і її назву
  if (d) return { ...d, main: entityId, name: d.registry.find((r) => r.entity_id === entityId)?.device_id ? d.name : '' };
  return {
    id: 'entity:' + entityId, device: null, name: '', area_id: null, main: entityId, entities: [entityId], registry: [],
  };
}

export function isOn(st) {
  if (!st) return false;
  const s = st.state;
  if (domainOf(st.entity_id) === 'climate') return s !== 'off' && s !== 'unavailable';
  if (domainOf(st.entity_id) === 'alarm_control_panel') return s !== 'disarmed' && s !== 'unavailable';
  return ['on', 'open', 'opening', 'playing', 'unlocked', 'home', 'heat', 'cool', 'auto', 'dry', 'fan_only', 'heat_cool', 'cleaning'].includes(s);
}

export function friendly(ha, entityId) {
  const st = ha.states[entityId];
  const reg = ha.entities.find((e) => e.entity_id === entityId);
  return reg?.name || st?.attributes?.friendly_name || entityId;
}
