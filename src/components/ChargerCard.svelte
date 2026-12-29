<script>
  // Зарядка авто (packages/zariadka.yaml, власна прошивка charger-1.x): стан, струм, дозвіл, «зарядити зараз».
  import Icon from './Icon.svelte';
  import { ha, callService } from '../lib/ha.svelte.js';
  const RAW = 'sensor.zariadka_dani', AMPS = 'number.zariadka_strum', SW = 'switch.zariadka_dozvil';
  const raw = $derived(ha.states[RAW]);
  const a = $derived(raw?.attributes ?? {});
  const online = $derived(['0', '1', '2', '3'].includes(raw?.state));
  const month = $derived(isFinite(Number(ha.states['sensor.zariadka_misiats']?.state)) ? ha.states['sensor.zariadka_misiats'] : null);
  const f = (x, d) => Number(x || 0).toLocaleString('uk-UA', { minimumFractionDigits: d, maximumFractionDigits: d });
  const cap = (t) => (t ? t[0].toUpperCase() + t.slice(1) : '');
  const alarm = $derived(a.block >= 10);
  const problem = $derived(alarm || (a.block >= 3 && a.block <= 8));
  const charging = $derived(a.car === 2 && a.block === 0);
  const title = $derived(charging ? 'Заряджає' : a.block > 1 ? cap(a.block_text) : a.car === 1 ? "Машина під'єднана" : 'Готова заряджати');
  const color = $derived(!online ? 'var(--muted)' : problem ? '#ff453a' : charging || a.block === 9 ? '#64a8ff' : a.block ? '#ffb020' : '#30d158');
  // показуємо вибраний струм одразу, не чекаючи відповіді зарядки
  let want = $state(null), timer, busy = $state(false), err = $state('');
  const amps = $derived(want ?? Number(a.amps_set));
  const max = $derived(Number(a.amps_max) || 16);
  async function call(domain, service, data, entity_id) {
    busy = true; err = '';
    try { await callService(domain, service, data, { entity_id }); } catch (e) { err = 'Зарядка не виконала команду'; }
    busy = false;
  }
  function step(d) {
    const v = amps + d; if (v < 6 || v > max) return;
    want = v; clearTimeout(timer);
    timer = setTimeout(async () => { await call('number', 'set_value', { value: v }, AMPS); if (want === v) want = null; }, 800);
  }
</script>

{#if raw}
  <div class="card" class:bad={online && problem}>
    <div class="head">
      <span class="ico" style:color={color}><Icon name="mdi:ev-station" size={30} /></span>
      <div class="grow">
        <div class="big">{online ? title : "Зарядка не на зв'язку"}</div>
        <div class="sub">
          {#if !online}Вимкнений автомат або немає Wi-Fi
          {:else if charging}{f(a.power / 1000, 1)} кВт · {f(a.current, 1)} А
          {:else if a.car === 0}Машини немає · {a.voltage} В
          {:else}Машина під'єднана · {a.voltage} В{/if}
        </div>
      </div>
      {#if online}<a class="open" href="http://192.168.1.22" target="_blank" rel="noopener" aria-label="Сторінка зарядки (лише вдома)"><Icon name="mdi:open-in-new" size={20} /></a>{/if}
    </div>
    {#if online}
      <div class="flows">
        <div class="f"><b>{f(a.session_kwh, 2)}</b><span>кВт·год за сеанс</span></div>
        <div class="f"><b>{f(a.total_kwh, 1)}</b><span>кВт·год усього</span></div>
        <div class="f"><b class:red={a.neutral > 30}>{a.neutral} В</b><span>нейтраль–земля</span></div>
      </div>
      <div class="amps">
        <button onclick={() => step(-2)} disabled={amps <= 6} aria-label="Менший струм">−</button>
        <span><b>{amps} А</b><small>≈ {f(amps * (a.voltage || 230) / 1000, 1)} кВт · найбільше {max} А</small></span>
        <button onclick={() => step(2)} disabled={amps >= max} aria-label="Більший струм">+</button>
      </div>
      {#if alarm}
        <div class="warn">Від'єднайте машину. Скинути аварію можна лише на сторінці зарядки, коли знайдено причину.</div>
      {:else}
        <div class="btns">
          {#if a.block === 9}<button class="pri" disabled={busy} onclick={() => call('button', 'press', {}, 'button.zariadka_zaraz')}>Зарядити зараз</button>{/if}
          <button class:pri={a.stopped} class:stop={!a.stopped && charging} disabled={busy} onclick={() => call('switch', a.stopped ? 'turn_on' : 'turn_off', {}, SW)}>{a.stopped ? 'Дозволити заряджання' : 'Зупинити'}</button>
        </div>
      {/if}
      {#if month}<div class="month"><span>За цей місяць</span><b>{f(month.state, 1)} кВт·год · {f(ha.states['sensor.zariadka_misiats_hrn']?.state, 2)} грн</b></div>{/if}
      {#if !a.leak_ok}<div class="note">Захист від витоку в зарядці ще не перевірений.</div>{/if}
      {#if err}<div class="warn">{err}</div>{/if}
    {/if}
  </div>
{/if}

<style>
  .card { background: var(--tile); border-radius: var(--r-tile); padding: 16px; }
  .card.bad { background: linear-gradient(160deg, #4a1c1a, var(--tile) 70%); }
  .head { display: flex; gap: 14px; align-items: center; } .grow { flex: 1; min-width: 0; }
  .ico { width: 52px; height: 52px; border-radius: 16px; display: grid; place-items: center; background: var(--pw); flex: none; }
  .big { font-size: 18px; font-weight: 700; } .sub { color: var(--muted); font-size: 13px; margin-top: 2px; }
  .open { color: var(--muted); padding: 10px; display: grid; }
  .flows { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin: 14px 0 10px; }
  .f { background: var(--pw); border-radius: 14px; padding: 10px 6px; display: flex; flex-direction: column; align-items: center; gap: 2px; text-align: center; }
  .f b { font-size: 16px; } .f span { font-size: 11px; color: var(--muted); } .red { color: #ff453a; }
  .amps { display: flex; align-items: center; gap: 10px; }
  .amps span { flex: 1; display: flex; flex-direction: column; align-items: center; } .amps b { font-size: 22px; } .amps small { color: var(--muted); font-size: 12px; text-align: center; }
  .amps button { all: unset; cursor: pointer; width: 48px; height: 48px; border-radius: 14px; background: var(--pw); display: grid; place-items: center; font-size: 24px; }
  .btns { display: flex; gap: 8px; margin-top: 12px; }
  .btns button { all: unset; cursor: pointer; flex: 1; box-sizing: border-box; text-align: center; padding: 14px 8px; border-radius: 14px; background: var(--pw); font-weight: 600; font-size: 15px; }
  .btns .pri { background: var(--accent); color: #fff; } .btns .stop { background: rgba(255,69,58,.22); }
  button:disabled { opacity: .4; }
  button:focus-visible, a:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .month { display: flex; justify-content: space-between; gap: 10px; margin-top: 12px; padding-top: 10px; border-top: 1px solid var(--line); font-size: 14px; } .month span { color: var(--muted); } .month b { white-space: nowrap; }
  .note { margin-top: 10px; font-size: 12px; color: var(--muted); }
  .warn { margin-top: 10px; font-size: 13px; padding: 10px; border-radius: 12px; background: rgba(255,69,58,.18); }
</style>
