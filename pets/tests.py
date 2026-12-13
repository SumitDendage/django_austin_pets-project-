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

    def test_retrieve_update_delete_pet(self):
        pet = Pet.objects.get(name='Rex')
        url = reverse('pet-detail', args=[pet.id])
        self.assertEqual(self.client.get(url).data['breed'], 'Beagle')
        resp = self.client.patch(url, {'adopted': True}, format='json')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertTrue(resp.data['adopted'])
        self.assertEqual(self.client.delete(url).status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Pet.objects.filter(pk=pet.id).exists())

    def test_create_pet_requires_name(self):
        resp = self.client.post(reverse('pet-list-create'), {'breed': 'Poodle'}, format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('name', resp.data)


class PagesTestCase(TestCase):
    def setUp(self):
        Pet.objects.create(name='Rex', breed='Beagle', age=3, monthly_rent_budget=1200)
        Pet.objects.create(name='Bo', breed='Beagle', age=1, monthly_rent_budget=1000)

    def test_visualization_aggregates_by_breed(self):
        resp = self.client.get(reverse('rent_visualization'))
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.context['labels'], ['Beagle'])
        self.assertEqual(resp.context['data'], [1100])

    def test_weather_without_api_key(self):
        from unittest import mock
        with mock.patch.dict('os.environ', {}, clear=False) as env:
            env.pop('OPENWEATHER_API_KEY', None)
            resp = self.client.get(reverse('weather-zip', args=['78701']))
        self.assertEqual(resp.status_code, 503)
