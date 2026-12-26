"""Only new registrations require an email code. Login stays on SimpleJWT."""
import secrets
from datetime import timedelta
from smtplib import SMTPException

from django.conf import settings
from django.contrib.auth.hashers import check_password, make_password
from django.contrib.auth.models import User
from django.core.mail import send_mail
from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework import serializers
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView

from .models import SignupCode
from .serializers import RegisterSerializer


class SendLimit(AnonRateThrottle):
    rate = "10/hour"
    scope = "signup-mail"


class VerifyLimit(AnonRateThrottle):
    rate = "30/minute"
    scope = "signup-verify"


class PublicSignup(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []


class SendCodeView(PublicSignup):
    throttle_classes = [SendLimit]

    def post(self, request):
        # Check username, email and password before sending. No User is saved yet.
        form = RegisterSerializer(data=request.data)
        form.is_valid(raise_exception=True)
        email = form.validated_data["email"]
        code = f"{secrets.randbelow(1_000_000):06d}"
        try:
            with transaction.atomic():
                row, created = SignupCode.objects.select_for_update().get_or_create(
                    email=email, defaults={"sent_at": timezone.now(), "digest": ""}
                )
                now = timezone.now()
                if not created and now < row.sent_at + timedelta(seconds=60):
                    return Response({"detail": "Wait 60 seconds between codes."}, status=429)
                row.digest = make_password(code)
                row.sent_at = now
                row.attempts = 0
                row.save()
                sent = send_mail(
                    "StudyDesk verification code",
                    f"Your StudyDesk code is {code}. It expires in 5 minutes. "
                    "Do not share this code. Ignore if you did not request it.",
                    settings.DEFAULT_FROM_EMAIL, [email],
                )
                if not sent:
                    raise SMTPException("Mail was not accepted")
        except (SMTPException, OSError):
            # Roll back the new code, so a failed resend preserves the last one.
            return Response({"detail": "Email failed. Check Gmail settings and retry."},
                            status=503)
        return Response({"preview": settings.MAIL_MODE == "console"})


class CodeInput(serializers.Serializer):
    code = serializers.RegexField(r"^[0-9]{6}$")


class RegisterView(PublicSignup):
    throttle_classes = [VerifyLimit]

    def post(self, request):
        otp = CodeInput(data=request.data)
        otp.is_valid(raise_exception=True)
        form = RegisterSerializer(data=request.data)
        form.is_valid(raise_exception=True)
        email = form.validated_data["email"]
        try:
            with transaction.atomic():
                row = SignupCode.objects.select_for_update().filter(email=email).first()
                if not row or timezone.now() >= row.sent_at + timedelta(minutes=5):
                    return Response({"detail": "Request a new code."}, status=400)
                if row.attempts >= 5:
                    return Response({"detail": "Too many attempts. Request a new code."},
                                    status=429)
                if not check_password(otp.validated_data["code"], row.digest):
                    row.attempts += 1
                    row.save(update_fields=["attempts"])
                    return Response({"detail": "Incorrect code. Try again."}, status=400)
                if User.objects.filter(email__iexact=email).exists():
                    return Response({"detail": "Email already registered."}, status=400)
                form.save()
                row.delete()
        except IntegrityError:
            return Response({"detail": "That account is unavailable."}, status=400)
        return Response(form.data, status=201)
