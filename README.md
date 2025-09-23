# Django Austin Pets - Demo App (Detailed)

This repository is a compact, production-minded demo project built with **Django 4.2** and **Django REST Framework**. It demonstrates CRUD REST APIs, a third-party API integration, and a simple data visualization. This README now includes file-level descriptions, complexity analysis, and guidance to run, test, and extend the project.

---
## Project contents (high level)
- `app/` - Django project configuration (`settings.py`, `urls.py`, `wsgi.py`).
- `pets/` - Main app containing models, serializers, views, URLs, templates, and tests.
- `static/` - Static assets (JS placeholders).
- `requirements.txt` - Python dependencies.
- `Dockerfile`, `docker-compose.yml` - Containerized local dev setup.
- `.env.example` - Environment variables template.
- `README.md` - This file (detailed).
- `assets/images/` - Example images (dog photos, icons) used for documentation/demo.

---
## Endpoints & behavior
1. `GET /api/pets/` - List pets (ordered by newest). Supports pagination when extended. Returns array of pet objects.
2. `POST /api/pets/` - Create a pet. Accepts JSON body with `name`, `breed`, `age`, `adopted`, `monthly_rent_budget`.
3. `GET /api/pets/<id>/` - Retrieve pet by id.
4. `PUT /api/pets/<id>/` - Update pet.
5. `DELETE /api/pets/<id>/` - Delete pet.
6. `GET /api/weather/<zip>/` - Fetch current weather from OpenWeatherMap (demo integration).
7. `GET /pets/visualization/` - HTML page that renders a bar chart of average `monthly_rent_budget` by `breed` using Chart.js.

---
## How the code works (file-by-file summary)
- `pets/models.py` - `Pet` model with common fields. Uses Django ORM; typical CRUD maps to SQL operations.
- `pets/serializers.py` - `PetSerializer` used for input validation and transforming model instances to JSON.
- `pets/views.py`
  - `PetListCreateView` (ListCreateAPIView): `list()` performs `Pet.objects.all().order_by('-created_at')` then serializes results.
  - `PetRetrieveUpdateDestroyView` (RetrieveUpdateDestroyAPIView): standard DRF generic view that fetches by PK and performs update/delete.
  - `weather_by_zip`: makes an HTTP request to OpenWeatherMap with `requests` and returns a reduced JSON payload.
  - `rent_visualization_page`: aggregates average budgets by breed with Django ORM's `Avg` and renders the template.
- `pets/tests.py` - Basic tests for listing and creating pets using DRF test client.

---
## Complexity analysis (time & space)
> Note: Complexity refers to server-side operations per request, ignoring network latency and DB internal indexing/optimizations.

### `GET /api/pets/` (list)
- **Time**: O(n) where n = number of pets returned (ORM fetch + serialization). If the database returns m rows but you paginate to k, cost is O(k) for serialization; DB cost depends on query plan and indexes.
- **Space**: O(n) for the serialized response size in memory (proportional to number of objects returned and fields per object).

### `POST /api/pets/` (create)
- **Time**: O(1) for model validation and insert (constant-time operations per request). DB insertion depends on indices and constraints but is typically amortized O(1).
- **Space**: O(1) extra memory for the created object and serializer temp structures.

### `GET /api/pets/<id>/`, `PUT`, `DELETE`
- **Time**: O(1) for the ORM lookup by primary key (indexed), plus O(1) for update/delete/serialize. Worst case O(log n) if DB uses tree-based indexes—practically constant for single-row PK lookups.
- **Space**: O(1).

### `GET /api/weather/<zip>/`
- **Time**: O(1) on server side for processing, but overall latency includes network call to OpenWeatherMap (depends on external service response time).
- **Space**: O(1) for the small JSON subset returned.

### `GET /pets/visualization/`
- **Time**: O(b) where b = number of distinct breeds (aggregation uses GROUP BY; DB handles aggregation). Serializing b buckets and rendering chart is linear in b.
- **Space**: O(b) for arrays passed to template/JS.

### Notes on scaling
- Add pagination (limit/offset or cursor) to keep `GET /api/pets/` time/space O(k) for constant page size.
- Use DB indexes on commonly filtered fields (e.g., `breed`, `created_at`) to keep queries fast.
- For large datasets or heavy aggregation, consider pre-aggregated tables or scheduled jobs to cache reports.

---
## Where complexity matters in this repo (practical suggestions)
- Serialization can be a hotspot; keep payloads minimal (select only required fields).
- Avoid `N+1` problems by using `select_related` or `prefetch_related` when joining related models (not present in this simple model but keep in mind when expanding).
- Rate-limit or cache third-party API calls (weather endpoint) to avoid hitting external API limits and reduce response latency.
- For visualization with larger data, return a paginated or aggregated API (e.g., monthly averages) rather than raw per-row dumps.

---
## Assets & photos
The `assets/images/` folder contains sample dog photos and icons used for documentation. These are small placeholder images included for demos and should be replaced with production-ready media if needed.

---
## Running locally (quick recap)
1. Copy `.env.example` to `.env` and configure settings.
2. `docker-compose up --build` — runs Postgres and Django dev server.
3. Open `http://localhost:8000/api/pets/` or `http://localhost:8000/pets/visualization/`.

---
## Tests
Run `python manage.py test` to execute the demo tests in `pets/tests.py`.

---
## Extending & production notes
- Add authentication (JWT or session) if exposing write endpoints.
- Add pagination, filtering, and ordering (DRF provides utilities).
- Move static files to CDN and configure proper media storage for photos.
- Secure secrets and use environment-specific settings (e.g., `django-environ` or separate settings modules).

---
If you'd like, I can also:
- Generate a `docs/` folder with per-file code snippets and annotated complexity for every function.
- Add more realistic sample images (with different breeds) into `assets/images/`.
- Push the repo to a GitHub repository and create a PR-ready structure with CI (GitHub Actions).
