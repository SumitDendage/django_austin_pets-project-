from rest_framework import serializers
from .models import Pet

class PetSerializer(serializers.ModelSerializer):
    class Meta:
        model = Pet
        fields = ['id','name','breed','age','adopted','monthly_rent_budget','created_at']
        read_only_fields = ['id','created_at']
