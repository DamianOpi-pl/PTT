"""
URLs for history app
"""
from django.urls import path
from .views import (
    TransformationHistoryListCreateView,
    TransformationHistoryDetailView,
    TransformationHistoryRerunView
)

urlpatterns = [
    path('', TransformationHistoryListCreateView.as_view(), name='history-list-create'),
    path('<int:pk>/', TransformationHistoryDetailView.as_view(), name='history-detail'),
    path('<int:pk>/rerun/', TransformationHistoryRerunView.as_view(), name='history-rerun'),
]
