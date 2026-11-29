<script>
  // Вкладка «Параметри»: усі показники пристрою; тап — відкрити графік цього параметра.
  import Icon from './Icon.svelte';
  import { ha } from '../lib/ha.svelte.js';
  import { friendly, domainOf } from '../lib/model.js';
  import { stateText, timeAgo } from '../lib/format.js';
  import { iconFor } from '../lib/icons.js';
  import { ui } from '../lib/ui.svelte.js';

  let { device, onchart } = $props();
  const rows = $derived(device.entities.filter((e) => ha.states[e]).map((e) => ({ e, s: ha.states[e] })));
  // пошук, коли параметрів багато (Deye — понад сотню)
  let q = $state('');
  const shown = $derived(q.trim() ? rows.filter(({ e }) => (friendly(ha, e) + ' ' + e).toLowerCase().includes(q.trim().toLowerCase())) : rows);
  // Deye: зведення по фазах угорі
  const isDeye = $derived(device.entities.includes('sensor.deye_grid_l1_voltage'));
  const PH = ['l1', 'l2', 'l3'];
  const PROWS = [
    ['Мережа, В', 'grid_{p}_voltage'], ['Мережа, Вт', 'grid_{p}_power'],
    ['Вихід, В', 'output_{p}_voltage'], ['Вихід, А', 'output_{p}_current'],
    ['Будинок, Вт', 'load_consumption_{p}_power'],
  ];
  const pe = (t, p) => 'sensor.deye_' + t.replace('{p}', p);
  const pv = (e) => { const v = parseFloat(ha.states[e]?.state); return Number.isFinite(v) ? (Math.abs(v) >= 100 ? Math.round(v) : Math.round(v * 10) / 10).toLocaleString('uk-UA') : '—'; };
  const numeric = (s) => s && isFinite(Number(s.state)) && s.attributes?.unit_of_measurement;
</script>

{#if isDeye}
  <div class="ph">
    <span></span>{#each PH as p, i}<b>L{i + 1}</b>{/each}
    {#each PROWS as [label, t]}
      <span>{label}</span>
      {#each PH as p}<button onclick={() => onchart?.(pe(t, p))}>{pv(pe(t, p))}</button>{/each}
    {/each}
  </div>
{/if}
{#if rows.length > 20}<input class="q" type="search" placeholder="Пошук параметра (напр. напруга, L2, частота)" bind:value={q} />{/if}
<div class="list">
  {#each shown as { e, s } (e)}
    <button class="item" disabled={!numeric(s) && !['binary_sensor', 'climate', 'switch', 'light'].includes(domainOf(e))} onclick={() => onchart?.(e)}>
      <Icon name={iconFor(s)} size={22} />
      <span class="n">{friendly(ha, e).replace(device.name, '').trim() || friendly(ha, e)}<small>{timeAgo(s.last_changed)}</small></span>
      <span class="v">{stateText(s)}</span>
      {#if numeric(s)}<Icon name="mdi:chart-line" size={18} color="var(--muted)" />{/if}
    </button>
  {/each}
</div>

<style>
  .ph { display: grid; grid-template-columns: 1.3fr repeat(3, 1fr); gap: 4px 6px; align-items: center; background: var(--tile); border-radius: 16px; padding: 12px 14px; margin-bottom: 8px; font-size: 14px; }
  .ph b { text-align: center; color: var(--muted); font-size: 12px; } .ph span { color: var(--muted); font-size: 13px; }
  .ph button { all: unset; cursor: pointer; text-align: center; font-weight: 600; padding: 4px 0; border-radius: 8px; background: var(--pw); }
  .q { box-sizing: border-box; width: 100%; margin-bottom: 8px; padding: 10px 14px; border-radius: 14px; border: none; background: var(--tile); color: inherit; font-size: 15px; }
  .list { display: flex; flex-direction: column; gap: 6px; }
  .item { all: unset; box-sizing: border-box; display: flex; align-items: center; gap: 12px; padding: 12px 14px; background: var(--tile); border-radius: 16px; cursor: pointer; }
  .item:disabled { cursor: default; }
  .n { flex: 1; font-size: 15px; display: flex; flex-direction: column; }
  .n small { font-size: 12px; color: var(--muted); }
  .v { font-size: 15px; font-weight: 600; text-align: right; }
</style>
