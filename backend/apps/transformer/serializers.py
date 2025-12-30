"""
Serializers for transformer app
"""
from rest_framework import serializers


class TransformRequestSerializer(serializers.Serializer):
    """Serializer for transformation requests"""
    text = serializers.CharField(required=True, allow_blank=True)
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
