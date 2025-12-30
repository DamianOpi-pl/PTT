"""
Serializers for history app
"""
from rest_framework import serializers
from .models import TransformationHistory


class TransformationHistorySerializer(serializers.ModelSerializer):
    """Serializer for transformation history"""
    username = serializers.CharField(source='user.username', read_only=True)

    class Meta:
        model = TransformationHistory
        fields = [
            'id',
            'username',
            'operation',
            'parameters',
            'input_text',
            'output_text',
            'statistics',
            'created_at'
        ]
        read_only_fields = ['id', 'username', 'created_at']


class TransformationHistoryCreateSerializer(serializers.ModelSerializer):
    """Serializer for creating transformation history"""

    class Meta:
        model = TransformationHistory
        fields = [
            'operation',
            'parameters',
            'input_text',
            'output_text',
            'statistics'
        ]

    def create(self, validated_data):
        # Add user from request context
        validated_data['user'] = self.context['request'].user
        return super().create(validated_data)


class TransformationHistorySummarySerializer(serializers.ModelSerializer):
    """Serializer for transformation history list (without full text)"""
    username = serializers.CharField(source='user.username', read_only=True)
    input_preview = serializers.SerializerMethodField()
    output_preview = serializers.SerializerMethodField()

    class Meta:
        model = TransformationHistory
        fields = [
            'id',
            'username',
            'operation',
            'input_preview',
            'output_preview',
            'created_at'
        ]

    def get_input_preview(self, obj):
        """Get first 100 characters of input"""
        return obj.input_text[:100] + ('...' if len(obj.input_text) > 100 else '')

    def get_output_preview(self, obj):
        """Get first 100 characters of output"""
        return obj.output_text[:100] + ('...' if len(obj.output_text) > 100 else '')
