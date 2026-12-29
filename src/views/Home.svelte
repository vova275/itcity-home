<script>
  import Summary from '../components/Summary.svelte';
  import OutageCard from '../components/OutageCard.svelte';
  import DeyeCard from '../components/DeyeCard.svelte';
  import ChargerCard from '../components/ChargerCard.svelte';
  import CameraCard from '../components/CameraCard.svelte';
  import Favorites from '../components/Favorites.svelte';
  import Scenes from '../components/Scenes.svelte';
  import WeatherCard from '../components/WeatherCard.svelte';
  import Bell from '../components/Bell.svelte';
  import { ha } from '../lib/ha.svelte.js';
  import { greeting, WEATHER_UK, num } from '../lib/format.js';

  const weather = $derived(ha.states['weather.open_meteo'] || Object.values(ha.states).find((s) => s.entity_id.startsWith('weather.')));
  const hasOutage = $derived(!!ha.states['binary_sensor.svitlo_vidkliuchennia_zaraz']);
  const cameras = $derived(Object.keys(ha.states).filter((e) => e.startsWith('camera.') && ha.states[e].state !== 'unavailable'));
</script>

<header class="hero">
  <h1>{greeting()}</h1>
  <Bell />
</header>

<div class="top">
  <WeatherCard />
  <Summary />
</div>

<div class="duo">
  {#if cameras.length}
    <section><h2>Камери</h2><div class="cams">{#each cameras as c (c)}<CameraCard entity={c} />{/each}</div></section>
  {/if}
  {#if hasOutage}
    <section><h2>Світло і батарея</h2><OutageCard /><DeyeCard /></section>
  {/if}
</div>

{#if ha.states['sensor.zariadka_dani']}<section><h2>Зарядка авто</h2><ChargerCard /></section>{/if}

<Scenes />
<Favorites />

<style>
  .hero { padding: 6px 2px 16px; display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  h1 { font-size: 34px; margin: 0; font-weight: 800; letter-spacing: -.02em; }
  .hero p { margin: 4px 0 0; color: var(--muted); font-size: 18px; }
  h2 { font-size: 24px; margin: 26px 2px 12px; font-weight: 800; }
  .top { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--gap); }
  @media (min-width: 900px) { .top { grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: start; } }
  .duo { display: grid; grid-template-columns: minmax(0, 1fr); gap: 0 var(--gap); }
  @media (min-width: 900px) { .duo { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  .cams { display: grid; gap: var(--gap); }
</style>
