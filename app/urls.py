from django.contrib import admin
from django.urls import path, include
from pets import urls as pet_urls
from pets import views as pet_views
from django.views.generic import RedirectView

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include(pet_urls)),
    path('pets/visualization/', pet_views.rent_visualization_page, name='rent_visualization'),
    path('', RedirectView.as_view(url='/api/pets/')),
]
