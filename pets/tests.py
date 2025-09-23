from django.test import TestCase
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APIClient
from .models import Pet

class PetAPITestCase(TestCase):
    def setUp(self):
        self.client = APIClient()
        Pet.objects.create(name='Rex', breed='Beagle', age=3, adopted=False, monthly_rent_budget=1200)
        Pet.objects.create(name='Milo', breed='Labrador', age=5, adopted=True, monthly_rent_budget=1500)

    def test_list_pets(self):
        resp = self.client.get(reverse('pet-list-create'))
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertTrue(len(resp.data) >= 2)

    def test_create_pet(self):
        resp = self.client.post(reverse('pet-list-create'), {'name':'Luna','breed':'Poodle','age':2,'monthly_rent_budget':1000})
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Pet.objects.filter(name='Luna').count(), 1)
