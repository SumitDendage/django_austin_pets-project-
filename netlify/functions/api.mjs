// Serverless mirror of the Django REST API for the live demo on Netlify.
// Same routes, payloads and validation rules as pets/views.py + PetSerializer;
// data lives in Netlify Blobs instead of PostgreSQL.
import { getStore } from '@netlify/blobs';

const STORE = 'austin-pets';
const KEY = 'pets';
const MAX_PETS = 200;

const SEED = [
  ['Rex', 'Beagle', 3, false, 1200],
  ['Milo', 'Labrador', 5, true, 1500],
  ['Luna', 'Poodle', 2, false, 1000],
  ['Bella', 'German Shepherd', 4, false, 1650],
  ['Charlie', 'Labrador', 1, false, 1350],
  ['Daisy', 'Beagle', 6, true, 1100],
  ['Max', 'Boxer', 3, false, 1400],
  ['Coco', 'Poodle', 7, true, 1250],
];

const seedPets = () => {
  const now = Date.now();
  return SEED.map(([name, breed, age, adopted, budget], i) => ({
    id: i + 1, name, breed, age, adopted, monthly_rent_budget: budget,
    created_at: new Date(now - (SEED.length - i) * 3600_000).toISOString(),
  }));
};

const json = (body, status = 200) => new Response(status === 204 ? null : JSON.stringify(body), {
  status,
  headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
});

async function load(store) {
  const data = await store.get(KEY, { type: 'json' });
  if (Array.isArray(data)) return data;
  const pets = seedPets();
  await store.setJSON(KEY, pets);
  return pets;
}

const isUint = (v) => Number.isInteger(v) && v >= 0 && v <= 2147483647;

// Mirrors PetSerializer: name required (<=100), breed optional (<=100),
// age / monthly_rent_budget PositiveIntegerField, adopted boolean.
export function validate(input, partial = false) {
  const errors = {};
  const out = {};
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    return { errors: { non_field_errors: ['Invalid data. Expected a dictionary.'] } };
  }
  if ('name' in input || !partial) {
    const name = typeof input.name === 'string' ? input.name.trim() : '';
    if (!name) errors.name = ['This field is required.'];
    else if (name.length > 100) errors.name = ['Ensure this field has no more than 100 characters.'];
    else out.name = name;
  }
  if ('breed' in input) {
    const breed = input.breed == null ? '' : String(input.breed).trim();
    if (breed.length > 100) errors.breed = ['Ensure this field has no more than 100 characters.'];
    else out.breed = breed;
  } else if (!partial) out.breed = '';
  for (const field of ['age', 'monthly_rent_budget']) {
    if (field in input && input[field] !== '' && input[field] != null) {
      const n = Number(input[field]);
      if (!isUint(n)) errors[field] = ['Ensure this value is greater than or equal to 0.'];
      else out[field] = n;
    } else if (!partial) out[field] = 0;
  }
  if ('adopted' in input) {
    const a = input.adopted;
    if (typeof a === 'boolean') out.adopted = a;
    else if (['true', 'false', '1', '0'].includes(String(a).toLowerCase())) out.adopted = ['true', '1'].includes(String(a).toLowerCase());
    else errors.adopted = ['Must be a valid boolean.'];
  } else if (!partial) out.adopted = false;
  return Object.keys(errors).length ? { errors } : { data: out };
}

export function breedStats(pets) {
  const groups = new Map();
  for (const p of pets) {
    const key = p.breed || 'Unknown';
    const g = groups.get(key) || { total: 0, count: 0 };
    g.total += p.monthly_rent_budget; g.count += 1;
    groups.set(key, g);
  }
  const rows = [...groups].map(([breed, g]) => ({ breed, avg_budget: Math.trunc(g.total / g.count), count: g.count }));
  rows.sort((a, b) => b.avg_budget - a.avg_budget);
  return { labels: rows.map((r) => r.breed), data: rows.map((r) => r.avg_budget), rows };
}

async function readBody(req) {
  const text = await req.text();
  if (text.length > 10_000) return { tooLarge: true };
  try { return { body: text ? JSON.parse(text) : {} }; } catch { return { invalid: true }; }
}

async function weather(zip) {
  const key = process.env.OPENWEATHER_API_KEY;
  if (!key) return json({ detail: 'OPENWEATHER_API_KEY not configured' }, 503);
  if (!/^[0-9]{5}$/.test(zip)) return json({ detail: 'Expected a 5-digit US ZIP code' }, 400);
  try {
    const url = `https://api.openweathermap.org/data/2.5/weather?zip=${zip}&units=imperial&appid=${encodeURIComponent(key)}`;
    const r = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!r.ok) return json({ detail: 'Error fetching weather', error: `upstream ${r.status}` }, 502);
    const d = await r.json();
    return json({ name: d.name, temp_f: d.main?.temp, weather: d.weather?.[0]?.description });
  } catch (e) {
    return json({ detail: 'Error fetching weather', error: String(e.message || e) }, 502);
  }
}

export async function handle(req, store) {
  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/\.netlify\/functions\/api/, '/api').replace(/\/+$/, '') || '/';
  const method = req.method.toUpperCase();

  if (path === '/api' || path === '/api/health') return json({ ok: true, service: 'austin-pets-api', endpoints: ['/api/pets/', '/api/pets/<id>/', '/api/weather/<zip>/', '/api/stats/breeds/'] });

  const weatherMatch = path.match(/^\/api\/weather\/([^/]+)$/);
  if (weatherMatch && method === 'GET') return weather(decodeURIComponent(weatherMatch[1]));

  if (path === '/api/stats/breeds' && method === 'GET') return json(breedStats(await load(store)));

  if (path === '/api/reset' && method === 'POST') {
    const pets = seedPets();
    await store.setJSON(KEY, pets);
    return json({ reset: true, count: pets.length });
  }

  if (path === '/api/pets') {
    const pets = await load(store);
    if (method === 'GET') {
      return json([...pets].sort((a, b) => b.created_at.localeCompare(a.created_at)));
    }
    if (method === 'POST') {
      const { body, invalid, tooLarge } = await readBody(req);
      if (tooLarge) return json({ detail: 'Request body too large' }, 413);
      if (invalid) return json({ detail: 'JSON parse error' }, 400);
      const { data, errors } = validate(body);
      if (errors) return json(errors, 400);
      if (pets.length >= MAX_PETS) return json({ detail: `Demo limit of ${MAX_PETS} pets reached. Use reset.` }, 409);
      const pet = { id: pets.reduce((m, p) => Math.max(m, p.id), 0) + 1, ...data, created_at: new Date().toISOString() };
      pets.push(pet);
      await store.setJSON(KEY, pets);
      return json(pet, 201);
    }
    return json({ detail: `Method "${method}" not allowed.` }, 405);
  }

  const detail = path.match(/^\/api\/pets\/(\d+)$/);
  if (detail) {
    const pets = await load(store);
    const idx = pets.findIndex((p) => p.id === Number(detail[1]));
    if (idx === -1) return json({ detail: 'No Pet matches the given query.' }, 404);
    if (method === 'GET') return json(pets[idx]);
    if (method === 'DELETE') {
      pets.splice(idx, 1);
      await store.setJSON(KEY, pets);
      return json(null, 204);
    }
    if (method === 'PUT' || method === 'PATCH') {
      const { body, invalid, tooLarge } = await readBody(req);
      if (tooLarge) return json({ detail: 'Request body too large' }, 413);
      if (invalid) return json({ detail: 'JSON parse error' }, 400);
      const { data, errors } = validate(body, method === 'PATCH');
      if (errors) return json(errors, 400);
      pets[idx] = { ...pets[idx], ...data };
      await store.setJSON(KEY, pets);
      return json(pets[idx]);
    }
    return json({ detail: `Method "${method}" not allowed.` }, 405);
  }

  return json({ detail: 'Not found.' }, 404);
}

export default async (req) => handle(req, getStore(STORE));

export const config = { path: ['/api', '/api/*'] };
