<script>
  // Історія нарахувань за комунальні по місяцях (packages/komunalka.yaml, sensor.komunalka_istoriia_narakhuvan).
  import { ha } from '../lib/ha.svelte.js';
  let { entity } = $props();
  const MONTHS = ['Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень', 'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень'];
  const uah = (x) => Number(x || 0).toLocaleString('uk-UA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const months = $derived(ha.states[entity]?.attributes?.misiatsi ?? []);
  const years = $derived([...new Set(months.map((m) => m.m.slice(0, 4)))]);
  let picked = $state(null);
  const year = $derived(years.includes(picked) ? picked : years[0]);
  const rows = $derived(months.filter((m) => m.m.startsWith(year)).map((m) => ({ ...m, title: MONTHS[Number(m.m.slice(5)) - 1], sum: m.p.reduce((s, p) => s + p.s, 0) })));
  const total = $derived(rows.reduce((s, r) => s + r.sum, 0));
  const by = $derived.by(() => { const o = {}; for (const r of rows) for (const p of r.p) o[p.n] = (o[p.n] || 0) + p.s; return Object.entries(o).sort((a, b) => b[1] - a[1]); });
  const mon = (k) => MONTHS[Number(k.slice(5)) - 1].toLowerCase();
  // сума за кілька місяців: коли за них не було квитанції
  const span = (p, m) => (p.z && p.z !== m ? ` (${mon(p.z)}–${mon(m)} разом)` : '');
</script>

{#if months.length}
  <h2>Історія нарахувань</h2>
  <div class="box">
    <div class="ys">{#each years as y (y)}<button class:on={y === year} aria-pressed={y === year} onclick={() => (picked = y)}>{y}</button>{/each}</div>
    <div class="top"><span>За {year} рік</span><b>{uah(total)} грн</b></div>
    {#each by as [n, s] (n)}<div class="r mut"><span>{n}</span><span>{uah(s)}</span></div>{/each}
    {#each rows as r (r.m)}
      <div class="m">
        <div class="h"><b>{r.title}</b><b>{uah(r.sum)} грн</b></div>
        {#each r.p as p}<div class="r"><span>{p.n}{#if span(p, r.m)}<small>{span(p, r.m)}</small>{/if}</span><span>{p.z ? '≈ ' : ''}{uah(p.s)}</span></div>{/each}
      </div>
    {/each}
    {#if rows.some((r) => r.p.some((p) => p.z))}<small class="mut note">≈ вирахувано з боргу наступного місяця, бо квитанції за цей місяць немає</small>{/if}
  </div>
{/if}

<style>
  h2 { font-size: 22px; font-weight: 800; margin: 24px 2px 10px; }
  .box { background: var(--tile); border-radius: var(--r-tile); padding: 14px 16px; }
  .ys { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; }
  .ys button { all: unset; cursor: pointer; padding: 9px 14px; border-radius: 99px; background: var(--pw); font-size: 14px; } .ys .on { background: var(--accent); color: #fff; }
  .top, .h, .r { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; }
  .top { margin-bottom: 6px; } .top span, .mut, small { color: var(--muted); } .top b { font-size: 22px; } b, .r span:last-child { white-space: nowrap; }
  .r { font-size: 14px; padding: 2px 0; } .r small { font-size: 12px; }
  .m { border-top: 1px solid var(--line); margin-top: 10px; padding-top: 10px; } .m .h { margin-bottom: 4px; }
  .note { display: block; margin-top: 12px; font-size: 12px; }
</style>
