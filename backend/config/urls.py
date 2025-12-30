"""
URL configuration for PTT (Powerful Text Transformer) project.
"""

from django.contrib import admin
from django.urls import path, include
from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)

urlpatterns = [
    path("admin/", admin.site.urls),

    # JWT Authentication
    path("api/token/", TokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("api/token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),

    # API endpoints
    path("api/users/", include("users.urls")),
    path("api/transform/", include("transformer.urls")),
    path("api/history/", include("history.urls")),
]
