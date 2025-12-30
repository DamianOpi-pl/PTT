"""
Models for history app
"""
from django.db import models
from django.contrib.auth.models import User


class TransformationHistory(models.Model):
    """
    Model to store user's transformation history
    """
    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='transformations'
    )
    operation = models.CharField(max_length=100)
    parameters = models.JSONField(default=dict, blank=True)
    input_text = models.TextField()
    output_text = models.TextField()
    statistics = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        verbose_name = 'Transformation History'
        verbose_name_plural = 'Transformation Histories'

    def __str__(self):
        return f"{self.user.username} - {self.operation} - {self.created_at}"
