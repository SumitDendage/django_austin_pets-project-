import test from 'node:test';
import assert from 'node:assert/strict';
import { handle, validate, breedStats } from '../netlify/functions/api.mjs';

// In-memory stand-in for a Netlify Blobs store.
const memoryStore = () => {
  const data = new Map();
  return {
    async get(key) { return data.has(key) ? JSON.parse(data.get(key)) : null; },
    async setJSON(key, value) { data.set(key, JSON.stringify(value)); },
  };
};
const call = async (store, method, path, body) => {
  const res = await handle(new Request(`https://demo.test${path}`, {
    method, body: body === undefined ? undefined : JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  }), store);
  return { status: res.status, data: res.status === 204 ? null : await res.json() };
};

test('validate mirrors PetSerializer rules', () => {
  assert.deepEqual(validate({ breed: 'Poodle' }).errors, { name: ['This field is required.'] });
  assert.ok(validate({ name: 'x'.repeat(101) }).errors.name);
  assert.ok(validate({ name: 'Rex', age: -1 }).errors.age);
  assert.deepEqual(validate({ name: ' Rex ' }).data, { name: 'Rex', breed: '', age: 0, monthly_rent_budget: 0, adopted: false });
  assert.deepEqual(validate({ adopted: 'true' }, true).data, { adopted: true });
});

test('breedStats averages per breed, highest first, like the Django view', () => {
  const s = breedStats([
    { breed: 'Beagle', monthly_rent_budget: 1200 },
    { breed: 'Beagle', monthly_rent_budget: 1000 },
    { breed: '', monthly_rent_budget: 1500 },
  ]);
  assert.deepEqual(s.labels, ['Unknown', 'Beagle']);
  assert.deepEqual(s.data, [1500, 1100]);
});

test('CRUD round trip through the handler', async () => {
  const store = memoryStore();
  const list = await call(store, 'GET', '/api/pets/');
  assert.equal(list.status, 200);
  assert.equal(list.data.length, 8);

  const created = await call(store, 'POST', '/api/pets/', { name: 'Luna', breed: 'Poodle', age: 2, monthly_rent_budget: 1000 });
  assert.equal(created.status, 201);
  assert.equal(created.data.id, 9);

  const bad = await call(store, 'POST', '/api/pets/', { breed: 'Poodle' });
  assert.equal(bad.status, 400);

  const patched = await call(store, 'PATCH', `/api/pets/${created.data.id}/`, { adopted: true });
  assert.equal(patched.data.adopted, true);

  assert.equal((await call(store, 'DELETE', `/api/pets/${created.data.id}/`)).status, 204);
  assert.equal((await call(store, 'GET', `/api/pets/${created.data.id}/`)).status, 404);
});

test('weather endpoint reports a missing API key', async () => {
  delete process.env.OPENWEATHER_API_KEY;
  const res = await call(memoryStore(), 'GET', '/api/weather/78701/');
  assert.equal(res.status, 503);
});
