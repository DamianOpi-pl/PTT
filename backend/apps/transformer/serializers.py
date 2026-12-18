"""
Serializers for transformer app
"""
from django.conf import settings
from rest_framework import serializers


class TransformRequestSerializer(serializers.Serializer):
    """Serializer for transformation requests"""
    text = serializers.CharField(required=True, allow_blank=True, trim_whitespace=False)

    def validate_text(self, value: str) -> str:
        limit = settings.TRANSFORM_MAX_TEXT_LENGTH
        if len(value) > limit:
            raise serializers.ValidationError(f'Text is too long (limit: {limit} characters).')
        return value

    operation = serializers.CharField(required=True)
    parameters = serializers.DictField(required=False, default=dict)


class TransformResponseSerializer(serializers.Serializer):
    """Serializer for transformation responses"""
    input_text = serializers.CharField()
    output_text = serializers.CharField()
    operation = serializers.CharField()
    parameters = serializers.DictField()
    statistics = serializers.DictField()


class OperationListSerializer(serializers.Serializer):
    """Serializer for listing available operations"""
    name = serializers.CharField()
    description = serializers.CharField()
    parameters = serializers.ListField()
