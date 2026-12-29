<script>
  // Витрати на зарядку авто по місяцях, день/ніч (packages/zariadka_vytraty.yaml).
  import { ha } from '../lib/ha.svelte.js';
  const MONTHS = ['Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень', 'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень'];
  const f = (x, d) => Number(x || 0).toLocaleString('uk-UA', { minimumFractionDigits: d, maximumFractionDigits: d });
  const rows = $derived(Object.entries(ha.states['sensor.zariadka_oblik']?.attributes?.misiatsi ?? {}).sort((a, b) => b[0].localeCompare(a[0]))
    .map(([k, m]) => ({ k, title: `${MONTHS[Number(k.slice(5)) - 1]} ${k.slice(0, 4)}`, ...m, kwh: m.d + m.n, uah: m.dh + m.nh })));
  const year = $derived(rows[0]?.k.slice(0, 4));
  const inYear = $derived(rows.filter((r) => r.k.startsWith(year)));
  const sum = (a, k) => a.reduce((s, r) => s + r[k], 0);
  let all = $state(false);
</script>

{#if rows.length}
  <h2>Зарядка авто</h2>
  <div class="box">
    <div class="top"><span>Разом за {year} рік</span><b>{f(sum(inYear, 'uah'), 2)} грн</b></div>
    <small class="mut">{f(sum(inYear, 'kwh'), 1)} кВт·год{#if sum(inYear, 'kwh') > 0}{' '}· у середньому {f(sum(inYear, 'uah') / sum(inYear, 'kwh'), 2)} грн за кВт·год{/if}</small>
    {#each all ? rows : rows.slice(0, 6) as r (r.k)}
      <div class="m">
        <div class="h"><b>{r.title}</b><b>{f(r.uah, 2)} грн</b></div>
        <div class="bar" role="img" aria-label="Вночі {Math.round(r.kwh ? r.n / r.kwh * 100 : 0)} %"><i style:width={`${r.kwh ? r.n / r.kwh * 100 : 0}%`}></i></div>
        <div class="d"><span>☾ {f(r.n, 1)} кВт·год · {f(r.nh, 2)} грн</span><span>☀ {f(r.d, 1)} кВт·год · {f(r.dh, 2)} грн</span></div>
      </div>
    {/each}
    {#if rows.length > 6}<button onclick={() => (all = !all)}>{all ? 'Згорнути' : `Показати всі місяці (${rows.length})`}</button>{/if}
  </div>
{/if}

<style>
  h2 { font-size: 22px; font-weight: 800; margin: 24px 2px 10px; }
  .box { background: var(--tile); border-radius: var(--r-tile); padding: 14px 16px; }
  .top { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; } .top span, .mut { color: var(--muted); } .top b { font-size: 22px; white-space: nowrap; } .mut { font-size: 13px; }
  .m { border-top: 1px solid var(--line); margin-top: 12px; padding-top: 12px; }
  .h { display: flex; justify-content: space-between; gap: 10px; }
  .bar { height: 8px; border-radius: 99px; background: #ffd60a; overflow: hidden; margin: 8px 0; } .bar i { display: block; height: 100%; background: #7d7aff; }
  .d { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 2px 12px; font-size: 13px; color: var(--muted); }
  button { all: unset; cursor: pointer; display: block; width: 100%; box-sizing: border-box; text-align: center; margin-top: 14px; padding: 12px; border-radius: 14px; background: var(--pw); font-size: 14px; }
</style>
