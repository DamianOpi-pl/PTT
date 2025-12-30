"""
Views for history app
"""
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from .models import TransformationHistory
from .serializers import (
    TransformationHistorySerializer,
    TransformationHistoryCreateSerializer,
    TransformationHistorySummarySerializer
)


class TransformationHistoryListCreateView(generics.ListCreateAPIView):
    """
    List all transformations for authenticated user or create new history entry
    """
    permission_classes = (permissions.IsAuthenticated,)

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return TransformationHistoryCreateSerializer
        return TransformationHistorySummarySerializer

    def get_queryset(self):
        """Return only the authenticated user's transformations"""
        return TransformationHistory.objects.filter(user=self.request.user)


class TransformationHistoryDetailView(generics.RetrieveDestroyAPIView):
    """
    Retrieve or delete a specific transformation history entry
    """
    serializer_class = TransformationHistorySerializer
    permission_classes = (permissions.IsAuthenticated,)

    def get_queryset(self):
        """Return only the authenticated user's transformations"""
        return TransformationHistory.objects.filter(user=self.request.user)


class TransformationHistoryRerunView(generics.GenericAPIView):
    """
    Re-run a previous transformation
    """
    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request, pk):
        """
        Re-run a transformation from history

        Returns the original transformation data so the frontend can re-execute it
        """
        try:
            history = TransformationHistory.objects.get(pk=pk, user=request.user)
        except TransformationHistory.DoesNotExist:
            return Response(
                {'error': 'Transformation history not found'},
                status=status.HTTP_404_NOT_FOUND
            )

        # Return the transformation details for re-execution
        return Response({
            'operation': history.operation,
            'parameters': history.parameters,
            'input_text': history.input_text
        })
