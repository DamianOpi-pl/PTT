from django.contrib import admin
from .models import TransformationHistory


@admin.register(TransformationHistory)
class TransformationHistoryAdmin(admin.ModelAdmin):
    list_display = ('user', 'operation', 'created_at')
    list_filter = ('operation', 'created_at')
    search_fields = ('user__username', 'operation')
    readonly_fields = ('created_at',)
