from django.urls import include, path
from rest_framework.routers import SimpleRouter
from rest_framework_simplejwt.views import (
    TokenObtainPairView, TokenRefreshView, TokenBlacklistView,
)
from desk.signup import RegisterView, SendCodeView
from desk.views import MeView, TaskViewSet, MembersView, StatusView

router = SimpleRouter()
router.register("tasks", TaskViewSet, basename="task")
urlpatterns = [
    path("api/send-code/", SendCodeView.as_view()),
    path("api/register/", RegisterView.as_view()),
    path("api/login/", TokenObtainPairView.as_view()),
    path("api/refresh/", TokenRefreshView.as_view()),
    path("api/logout/", TokenBlacklistView.as_view()),
    path("api/me/", MeView.as_view()),
    path("api/members/", MembersView.as_view()),
    path("api/members/<int:pk>/", StatusView.as_view()),
    path("api/", include(router.urls)),
]
