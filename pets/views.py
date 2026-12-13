from rest_framework import generics, status
from rest_framework.response import Response
from .models import Pet
from .serializers import PetSerializer
from django.shortcuts import render
from django.http import JsonResponse
import os
import requests

class PetListCreateView(generics.ListCreateAPIView):
    queryset = Pet.objects.all().order_by('-created_at')
    serializer_class = PetSerializer

class PetRetrieveUpdateDestroyView(generics.RetrieveUpdateDestroyAPIView):
    queryset = Pet.objects.all()
    serializer_class = PetSerializer

# Simple third-party API integration (OpenWeatherMap)
def weather_by_zip(request, zipcode):
    api_key = os.getenv('OPENWEATHER_API_KEY')
    if not api_key:
        return JsonResponse({'detail':'OPENWEATHER_API_KEY not configured'}, status=503)
    try:
        resp = requests.get(
            'https://api.openweathermap.org/data/2.5/weather',
            params={'zip': zipcode, 'appid': api_key, 'units': 'imperial'},
            timeout=5
        )
        resp.raise_for_status()
    except requests.RequestException as e:
        return JsonResponse({'detail':'Error fetching weather','error':str(e)}, status=502)
    data = resp.json()
    # Return small subset
    return JsonResponse({
        'name': data.get('name'),
        'temp_f': data.get('main',{}).get('temp'),
        'weather': data.get('weather',[{}])[0].get('description')
    })

# Visualization page
def rent_visualization_page(request):
    # simple dataset aggregated in view
    from django.db.models import Avg
    qs = Pet.objects.values('breed').annotate(avg_budget=Avg('monthly_rent_budget')).order_by('-avg_budget')
    labels = [row['breed'] or 'Unknown' for row in qs]
    data = [int(row['avg_budget'] or 0) for row in qs]
    context = {'labels': labels, 'data': data}
    return render(request, 'pets/rent_visualization.html', context)
