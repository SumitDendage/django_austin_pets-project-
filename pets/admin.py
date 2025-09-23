from django.contrib import admin
from .models import Pet

@admin.register(Pet)
class PetAdmin(admin.ModelAdmin):
    list_display = ('id','name','breed','age','adopted','monthly_rent_budget','created_at')
    list_filter = ('adopted','breed')
    search_fields = ('name','breed')
