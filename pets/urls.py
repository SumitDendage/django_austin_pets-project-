from django.urls import path
from . import views

urlpatterns = [
    path('pets/', views.PetListCreateView.as_view(), name='pet-list-create'),
    path('pets/<int:pk>/', views.PetRetrieveUpdateDestroyView.as_view(), name='pet-detail'),
    path('weather/<str:zipcode>/', views.weather_by_zip, name='weather-zip'),
]
