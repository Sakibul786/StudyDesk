import re
from datetime import timedelta
from unittest.mock import patch
from django.core import mail
from django.core.cache import cache
from django.utils import timezone
from .models import SignupCode
from django.contrib.auth.models import User
from rest_framework.test import APITestCase, APIClient
from .models import Task


class DeskTests(APITestCase):
    def setUp(self):
        self.data = dict(username="learner", email="test@example.com",
                         password="Notebook9!Sky")
        cache.clear()
        self.assertEqual(self.client.post("/api/send-code/", self.data).status_code, 200)
        code = re.search(r"[0-9]{6}", mail.outbox[-1].body).group()
        result = self.client.post("/api/register/", {**self.data, "is_staff": True, "code": code})
        self.assertEqual(result.status_code, 201)
        self.assertNotIn("password", result.data)
        self.user = User.objects.get(username="learner")
        self.assertFalse(self.user.is_staff)
        self.staff = User.objects.create_user(username="teacher", is_staff=True)

    def login(self):
        pair = self.client.post("/api/login/", self.data).data
        self.client.credentials(HTTP_AUTHORIZATION="Bearer " + pair["access"])
        return {"refresh": pair["refresh"]}

    def test_registration(self):
        self.assertEqual(self.client.post("/api/send-code/", self.data).status_code, 400)
        weak = dict(self.data, username="second", password="123")
        self.assertEqual(self.client.post("/api/send-code/", dict(weak,email="other@example.com")).status_code, 400)

    def test_session(self):
        self.assertEqual(self.client.get("/api/me/").status_code, 401)
        token = self.login()
        self.assertEqual(self.client.get("/api/me/").data["id"], self.user.pk)
        self.assertIn("access", self.client.post("/api/refresh/", token).data)
        self.assertEqual(self.client.post("/api/logout/", token).status_code, 200)
        self.assertEqual(self.client.post("/api/refresh/", token).status_code, 401)

    def test_private_tasks(self):
        self.login()
        result = self.client.post("/api/tasks/", {"title": "Read", "owner": self.staff.id})
        task = Task.objects.get(pk=result.data["id"])
        self.assertEqual(task.owner, self.user)
        url = f"/api/tasks/{task.pk}/"
        self.assertTrue(self.client.patch(url, {"done": True}).data["done"])
        self.client.force_authenticate(self.staff)
        self.assertEqual(self.client.get("/api/tasks/").data, [])
        self.assertEqual(self.client.patch(url, {"title": "No"}).status_code, 404)
        self.assertEqual(self.client.delete(url).status_code, 404)
        self.client.force_authenticate(self.user)
        self.assertEqual(self.client.delete(url).status_code, 204)

    def test_permissions(self):
        self.login()
        url = f"/api/members/{self.user.id}/"
        change = {"is_active": False}
        self.assertEqual(self.client.get("/api/members/").status_code, 403)
        self.assertEqual(self.client.patch(url, change).status_code, 403)
        self.client.force_authenticate(self.staff)
        self.assertEqual(self.client.get("/api/members/").status_code, 200)
        self.assertEqual(self.client.patch(f"/api/members/{self.staff.id}/", change).status_code, 404)
        self.assertFalse(self.client.patch(url, change).data["is_active"])
        self.client = APIClient()
        self.assertEqual(self.client.post("/api/login/", self.data).status_code, 401)


class VerificationTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.data = dict(username="student", email="ab@example.com", password="StudyRiver!904")

    def send(self):
        return self.client.post("/api/send-code/", self.data)

    def verify(self, code):
        return self.client.post("/api/register/", dict(self.data, code=code))

    def test_required_expired_and_resend(self):
        self.assertEqual(self.client.post("/api/register/", self.data).status_code, 400)
        self.assertEqual(self.verify("000000").status_code, 400)
        with patch("desk.signup.secrets.randbelow", return_value=123):
            self.assertEqual(self.send().status_code, 200)
        self.assertEqual(self.send().status_code, 429)
        self.assertFalse(User.objects.exists())
        SignupCode.objects.update(sent_at=timezone.now()-timedelta(minutes=6))
        self.assertEqual(self.verify("000123").status_code, 400)
        with patch("desk.signup.secrets.randbelow", return_value=42):
            self.send()
        self.assertEqual(self.verify("000123").status_code, 400)
        self.assertEqual(self.verify("000042").status_code, 201)
        self.assertFalse(SignupCode.objects.exists())
        self.data.update(username="different", email="AB@example.com")
        self.assertEqual(self.send().status_code, 400)

    def test_wrong_attempts(self):
        with patch("desk.signup.secrets.randbelow", return_value=1):
            self.send()
        for _ in range(5):
            self.assertEqual(self.verify("000002").status_code, 400)
        self.assertEqual(self.verify("000001").status_code, 429)
        self.assertFalse(User.objects.exists())

    def test_mail_failure(self):
        with patch("desk.signup.send_mail", side_effect=OSError):
            self.assertEqual(self.send().status_code, 503)
        self.assertFalse(SignupCode.objects.exists())
