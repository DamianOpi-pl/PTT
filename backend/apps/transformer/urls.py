"""
URLs for transformer app
"""
from django.urls import path
from .views import OperationListView, TransformView

urlpatterns = [
    path('operations/', OperationListView.as_view(), name='operation-list'),
    path('transform/', TransformView.as_view(), name='transform'),
]
