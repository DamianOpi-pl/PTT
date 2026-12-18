"""
Views for transformer app
"""
from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
import logging

from rest_framework.permissions import AllowAny
from rest_framework.throttling import ScopedRateThrottle
from .registry import registry
from .serializers import (
    TransformRequestSerializer,
    TransformResponseSerializer,
    OperationListSerializer
)


logger = logging.getLogger(__name__)


class OperationListView(APIView):
    """
    List all available text transformation operations
    """
    permission_classes = (AllowAny,)

    def get(self, request):
        """Get list of all operations with their schemas"""
        operations = registry.list_operations()
        serializer = OperationListSerializer(operations, many=True)
        return Response(serializer.data)


class TransformView(APIView):
    """
    Execute a text transformation operation
    """
    permission_classes = (AllowAny,)
    throttle_classes = (ScopedRateThrottle,)
    throttle_scope = 'transform'

    def post(self, request):
        """
        Transform text using specified operation

        Request body:
        {
            "text": "input text",
            "operation": "operation_name",
            "parameters": {...}
        }
        """
        serializer = TransformRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        text = serializer.validated_data['text']
        operation_name = serializer.validated_data['operation']
        parameters = serializer.validated_data.get('parameters', {})

        try:
            # Get operation class from registry
            operation_class = registry.get(operation_name)

            # Create operation instance and execute
            operation = operation_class(parameters=parameters)
            output_text = operation.execute(text)

            # Calculate statistics
            statistics = operation.get_statistics(text, output_text)

            # Prepare response
            response_data = {
                'input_text': text,
                'output_text': output_text,
                'operation': operation_name,
                'parameters': parameters,
                'statistics': statistics
            }

            response_serializer = TransformResponseSerializer(response_data)
            return Response(response_serializer.data, status=status.HTTP_200_OK)

        except KeyError as e:
            return Response(
                {'error': f'Operation not found: {str(e)}'},
                status=status.HTTP_404_NOT_FOUND
            )
        except ValueError as e:
            return Response(
                {'error': f'Invalid parameters: {str(e)}'},
                status=status.HTTP_400_BAD_REQUEST
            )
        except Exception:
            # Details go to the server log only; never echo internals to the client.
            logger.exception("Transformation '%s' failed", operation_name)
            return Response(
                {'error': 'Transformation failed'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
