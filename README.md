# Austin Pets — Django REST API

A Django + Django REST Framework service for a pet-adoption platform: CRUD APIs for pet profiles, a third-party weather integration, and a Chart.js page that visualises adopters' monthly budget by breed. Containerised with Docker Compose and PostgreSQL.

<!-- live:start -->
[![Live demo](https://img.shields.io/badge/Live%20demo-sumitdendage--projects.netlify.app%2Faustin--pets-00C7B7?style=for-the-badge&logo=netlify&logoColor=white)](https://sumitdendage-projects.netlify.app/austin-pets/)
[![CI](https://github.com/SumitDendage/django_austin_pets-project-/actions/workflows/ci.yml/badge.svg)](https://github.com/SumitDendage/django_austin_pets-project-/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

**Live demo: [sumitdendage-projects.netlify.app/austin-pets](https://sumitdendage-projects.netlify.app/austin-pets/)**

[![Screenshot of the live site](docs/screenshot.jpg)](https://sumitdendage-projects.netlify.app/austin-pets/)
<!-- live:end -->

![Python](https://img.shields.io/badge/Python-3.10+-3776AB?logo=python&logoColor=white)
![Django](https://img.shields.io/badge/Django-4.2-092E20?logo=django&logoColor=white)
![DRF](https://img.shields.io/badge/Django%20REST%20Framework-3.15-A30000)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-database-4169E1?logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)

## API

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/pets/` | List pets, newest first |
| `POST` | `/api/pets/` | Create a pet (`name`, `breed`, `age`, `adopted`, `monthly_rent_budget`) |
| `GET` | `/api/pets/<id>/` | Retrieve a pet |
| `PUT` / `PATCH` | `/api/pets/<id>/` | Update a pet |
| `DELETE` | `/api/pets/<id>/` | Delete a pet |
| `GET` | `/api/weather/<zip>/` | Current weather for a US ZIP code (OpenWeatherMap; `503` until `OPENWEATHER_API_KEY` is set) |
| `GET` | `/pets/visualization/` | Bar chart of average monthly budget by breed |
| | `/admin/` | Django admin |

## Design

- **Models / serializers** – a single `Pet` model validated and serialised by `PetSerializer`.
- **Views** – DRF generic views (`ListCreateAPIView`, `RetrieveUpdateDestroyAPIView`) for CRUD; a function view proxies OpenWeatherMap and returns a trimmed payload.
- **Reporting** – the visualisation view aggregates with the ORM (`Avg` grouped by breed), so the database does the heavy lifting.
- **Configuration** – settings from environment variables (`.env`): `DATABASE_URL` (managed Postgres), else `POSTGRES_*` (docker-compose), else SQLite for zero-config local runs and CI. Secure-cookie / proxy-SSL settings switch on when `DEBUG=0`. Gunicorn for serving.

### Complexity

| Operation | Time | Notes |
|---|---|---|
| List pets | O(n) | add pagination to make it O(page size) |
| Create / retrieve / update / delete | O(1) | primary-key lookups are indexed |
| Weather lookup | O(1) server work | latency dominated by the external API; cache in production |
| Breed visualisation | O(b) | b = distinct breeds, aggregation runs in SQL |

## Run it

```bash
git clone https://github.com/SumitDendage/django_austin_pets-project-.git austin-pets
cd austin-pets
cp .env.example .env            # set DJANGO_SECRET_KEY and OPENWEATHER_API_KEY
docker-compose up --build       # Django on http://localhost:8000 + PostgreSQL
```

Without Docker (uses SQLite unless `DATABASE_URL` or `POSTGRES_HOST` is set):

```bash
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
python manage.py test           # 6 API / page tests in pets/tests.py
```

## Live demo

The live site is a dashboard (`demo/`) for the API: summary tiles, the average-budget-by-breed chart, a pets table with create / adopt / delete, and an API explorer that sends real requests.

Netlify cannot run a Django process, so the demo's backend is `netlify/functions/api.mjs`: a serverless mirror of the Django API with **the same routes, payloads and validation rules** (`PetSerializer`), storing data in Netlify Blobs instead of PostgreSQL. It is covered by `demo-tests/api.test.mjs` (`npm run test:demo`). To serve the Django app itself in production, deploy the Docker image to any container host (Render, Railway, Fly.io, AWS) with `DEBUG=0`, `ALLOWED_HOSTS`, `DJANGO_SECRET_KEY` and `DATABASE_URL` set.

```text
demo/                    # static dashboard (HTML/CSS/JS + vendored Chart.js)
netlify/functions/api.mjs  # serverless mirror of /api/*
demo-tests/              # node:test suite for the mirror
netlify.toml             # publish demo/, functions, security headers
```

## CI

GitHub Actions (`.github/workflows/ci.yml`) runs `manage.py check`, a missing-migrations check and the Django test suite against a PostgreSQL 15 service, plus the demo API tests.

## Next steps

Authentication on write endpoints (JWT), pagination and filtering, caching of weather responses, and photo uploads with object storage.

## Author

**Sumit Dendage** · [GitHub](https://github.com/SumitDendage) · [LinkedIn](https://www.linkedin.com/in/sumit-dendage-636a50201) · [Medium](https://dendagesumitbalkrishna123.medium.com)
