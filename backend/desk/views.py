from django.contrib.auth.models import User
from rest_framework import generics, viewsets
from rest_framework.permissions import AllowAny, IsAdminUser
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import Task
from .serializers import (
    RegisterSerializer, ProfileSerializer, StatusSerializer, TaskSerializer,
)


class MeView(APIView):
    def get(self, request):
        return Response(ProfileSerializer(request.user).data)


class TaskViewSet(viewsets.ModelViewSet):
    serializer_class = TaskSerializer

    def get_queryset(self):
        # Also scopes retrieve, update and delete by owner.
        return Task.objects.filter(owner=self.request.user)

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)


class MembersView(generics.ListAPIView):
    permission_classes = [IsAdminUser]
    queryset = User.objects.order_by("-id")
    serializer_class = ProfileSerializer


class StatusView(generics.UpdateAPIView):
    permission_classes = [IsAdminUser]
    queryset = User.objects.filter(is_staff=False, is_superuser=False)
    serializer_class = StatusSerializer
    http_method_names = ["patch", "options"]
